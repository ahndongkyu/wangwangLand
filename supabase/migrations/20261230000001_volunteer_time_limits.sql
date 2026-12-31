begin;

-- 공개 사유와 방문 시작 시간만 보관한다. 날짜마다 하나의 연속 구간을 설정한다.
create table public.volunteer_time_limits (
  day date primary key,
  start_time text not null,
  end_time text not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 150 and reason ~ '[^[:space:]]'),
  revision uuid not null default gen_random_uuid(),
  check (start_time <= end_time),
  check (start_time in ('10:00','10:30','11:00','13:00','13:30','14:00','14:30','15:00','15:30','16:00')),
  check (end_time in ('10:00','10:30','11:00','13:00','13:30','14:00','14:30','15:00','15:30','16:00'))
);
alter table public.volunteer_time_limits enable row level security;
revoke all on public.volunteer_time_limits from public, anon, authenticated;
grant select on public.volunteer_time_limits to anon, authenticated, service_role;
create policy read_volunteer_time_limits on public.volunteer_time_limits for select using (true);

-- 일정 등록과 같은 잠금을 사용하고, 다른 관리자가 먼저 바꾼 설정은 덮어쓰지 않는다.
create function public.set_volunteer_time_limit(
  p_day date, p_start text, p_end text, p_reason text, p_revision uuid
) returns void language plpgsql security definer set search_path=public as $$
declare current_revision uuid;
begin
  if not coalesce(public.is_admin(),false) then raise exception '관리자 권한이 필요합니다.'; end if;
  if p_day is null or p_day < (now() at time zone 'Asia/Seoul')::date then
    raise exception '오늘 이후 날짜를 선택해 주세요.';
  end if;
  perform pg_advisory_xact_lock(32027);
  select revision into current_revision from volunteer_time_limits where day=p_day;
  if current_revision is distinct from p_revision then
    raise exception '제한 설정이 변경되었습니다. 새로고침 후 다시 확인해 주세요.';
  end if;
  if p_start is null and p_end is null and p_reason is null then
    delete from volunteer_time_limits where day=p_day;
  else
    insert into volunteer_time_limits(day,start_time,end_time,reason)
    values(p_day,p_start,p_end,btrim(p_reason))
    on conflict (day) do update set start_time=excluded.start_time, end_time=excluded.end_time,
      reason=excluded.reason, revision=gen_random_uuid();
  end if;
end $$;
revoke all on function public.set_volunteer_time_limit(date,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.set_volunteer_time_limit(date,text,text,text,uuid) to authenticated;

create function public.volunteer_time_limit_reason(p_day date,p_time text)
returns text language sql stable security definer set search_path=public as $$
  select reason from volunteer_time_limits
  where day=p_day and (
    p_time is null or p_time !~ '^[0-9]{2}:[0-9]{2}$'
    or p_time between start_time and end_time
  )
$$;
revoke all on function public.volunteer_time_limit_reason(date,text) from public,anon,authenticated;

-- 기존 날짜 조회에도 하루 전체 제한을 반영한다.
create or replace function public.application_day_block_reason(p_day date, p_kind text, p_people integer default 1)
returns text language sql stable security definer set search_path=public as $$
  select coalesce((
    select case when e.category::text='closed' then '휴무일'
      when e.category::text='regular_volunteer' then '정기봉사일에는 5명 이상 단체 신청 제한'
      else '행사로 신청 제한' end
    from events e
    where e.starts_at < ((p_day+1)::timestamp at time zone 'Asia/Seoul')
      and (e.ends_at > (p_day::timestamp at time zone 'Asia/Seoul')
        or e.starts_at >= (p_day::timestamp at time zone 'Asia/Seoul'))
      and (e.category::text='closed'
        or (e.category::text='event' and e.application_block in (p_kind,'both'))
        or (p_kind='volunteer' and p_people>=5 and e.category::text='regular_volunteer'))
    order by (e.category::text='closed') desc limit 1
  ), (
    select reason from volunteer_time_limits
    where p_kind='volunteer' and day=p_day and start_time='10:00' and end_time='16:00'
  ))
$$;

create or replace function public.guard_application_calendar_dates()
returns trigger language plpgsql security definer set search_path=public as $$
declare days date[]; d date; reason text; kind text; people integer:=1; visit_time text;
begin
  perform pg_advisory_xact_lock(32027);
  if tg_table_name='volunteer_applications' then
    if new.status::text <> '일정변경요청' then new.reschedule_party_size:=null; end if;
    kind:='volunteer'; people:=new.party_size;
    if new.status::text='일정변경요청' then
      visit_time:=new.reschedule_time;
      days:=new.reschedule_dates::date[];
      people:=coalesce(new.reschedule_party_size,new.party_size);
    elsif new.status::text in ('접수','검토중') then
      visit_time:=new.available_time;
      days:=new.available_dates::date[];
    else return new; end if;
    if tg_op='UPDATE' and new.status=old.status and new.party_size=old.party_size
      and new.available_dates is not distinct from old.available_dates
      and new.available_time is not distinct from old.available_time
      and new.reschedule_dates is not distinct from old.reschedule_dates
      and new.reschedule_time is not distinct from old.reschedule_time
      and new.reschedule_party_size is not distinct from old.reschedule_party_size then return new; end if;
  else
    kind:='adoption';
    if new.status::text not in ('접수','검토중') then return new; end if;
    days:=new.visit_available_dates::date[];
    if tg_op='UPDATE' and new.status=old.status and new.visit_available_dates is not distinct from old.visit_available_dates then return new; end if;
  end if;
  foreach d in array coalesce(days,'{}'::date[]) loop
    reason:=public.application_day_block_reason(d,kind,people);
    if reason is null and kind='volunteer' then
      reason:=public.volunteer_time_limit_reason(d,visit_time);
    end if;
    if reason is not null then raise exception '신청 제한: % · %',d,reason; end if;
  end loop;
  return new;
end $$;

create or replace function public.guard_event_application_dates()
returns trigger language plpgsql security definer set search_path=public as $$
declare reason text; people integer:=1;
begin
  perform pg_advisory_xact_lock(32027);
  if new.category::text='closed' then new.application_block:='both';
  elsif new.category::text<>'event' then new.application_block:='none'; end if;
  if new.source_application_type in ('volunteer','adoption') and new.source_application_id is not null then
    if tg_op='UPDATE' and new.starts_at=old.starts_at
      and new.source_application_id is not distinct from old.source_application_id
      and new.source_application_type is not distinct from old.source_application_type then return new; end if;
    if new.source_application_type='volunteer' then
      select party_size into people from volunteer_applications where id=new.source_application_id;
    end if;
    reason:=public.application_day_block_reason((new.starts_at at time zone 'Asia/Seoul')::date,new.source_application_type,coalesce(people,1));
    if reason is null and new.source_application_type='volunteer' then
      reason:=public.volunteer_time_limit_reason(
        (new.starts_at at time zone 'Asia/Seoul')::date,
        to_char(new.starts_at at time zone 'Asia/Seoul','HH24:MI'));
    end if;
    if reason is not null then raise exception '신청 제한: % · %',(new.starts_at at time zone 'Asia/Seoul')::date,reason; end if;
  end if;
  return new;
end $$;

create or replace function public.application_calendar_conflicts(p_from timestamptz,p_to timestamptz)
returns table(event_id uuid,reason text) language plpgsql stable security definer set search_path=public as $$
begin
  if not coalesce(public.is_admin(),false) then raise exception '관리자 권한이 필요합니다.'; end if;
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>interval '93 days' then raise exception '조회 범위를 확인해주세요.'; end if;
  return query
    select e.id, restriction.message
    from events e
    left join volunteer_applications a on e.source_application_type='volunteer' and a.id=e.source_application_id
    cross join lateral (
      select coalesce(
        public.application_day_block_reason((e.starts_at at time zone 'Asia/Seoul')::date,e.source_application_type,coalesce(a.party_size,1)),
        case when e.source_application_type='volunteer' then
          public.volunteer_time_limit_reason((e.starts_at at time zone 'Asia/Seoul')::date,
            to_char(e.starts_at at time zone 'Asia/Seoul','HH24:MI'))
        end
      ) as message
    ) restriction
    where e.source_application_id is not null and e.source_application_type in ('volunteer','adoption')
      and e.starts_at>=greatest(p_from,now()) and e.starts_at<p_to
      and restriction.message is not null;
end $$;
commit;
