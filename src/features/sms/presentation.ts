function isFailure(state: string, code?: string) {
  return state === "failed" || Boolean(code && /^[123]\d{3}$/.test(code) && code !== "2000" && code !== "3000")
}

export function smsStatusPresentation(state: string, code?: string, lookupFailed = false) {
  if (state === "skipped") return { label: "미발송", className: "bg-muted text-muted-foreground" }
  if (code === "4000") return { label: "완료", className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" }
  if (code === "2000" || code === "3000" || (!code && state === "pending")) return { label: "진행 중", className: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" }
  if (isFailure(state, code)) return { label: "실패", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" }
  if (lookupFailed) return { label: "조회 불가", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" }
  return { label: "미확인", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" }
}

export function smsStatusExplanation(state: string, code?: string, lookupFailed = false, errorMessage?: string | null) {
  if (state === "failed" && !code) code = errorMessage?.match(/^([123]\d{3}) /)?.[1]
  if (state === "skipped") return "운영진이 문자 없이 처리했습니다."
  if (code === "4000") return "문자 전달이 완료됐습니다."
  if (code === "2000") return "솔라피가 발송 요청을 접수했습니다. 통신사로 전달되기를 기다리고 있습니다."
  if (code === "3000") return "통신사에 접수됐습니다. 발송 결과를 기다리고 있습니다."
  if (code === "3032") return "통신사 미가입 번호입니다. 신청서에 입력된 수신번호를 확인해 주세요."
  if (code === "3010") return "수신번호 형식이 올바르지 않습니다. 신청서의 연락처를 확인해 주세요."
  if (code === "3040") return "통신사 전송 시간이 초과됐습니다. 수신자에게 문자 수신 여부를 확인해 주세요."
  if (code === "3043") return "수신자의 휴대전화가 꺼져 있습니다. 수신자에게 연락 가능한 시간을 확인해 주세요."
  if (code === "3042") return "수신자가 통신이 어려운 지역에 있습니다. 수신자에게 문자 수신 여부를 확인해 주세요."
  if (code === "3044") return "수신자의 문자 보관함이 가득 찼습니다. 수신자에게 보관함 정리를 요청해 주세요."
  if (code === "3063" || code === "1026") return "중복 발송이 차단됐습니다. 기존 발송 내역을 확인해 주세요."
  if (code && ["1061", "1065", "2061", "2065", "3061"].includes(code)) return "수신 거부로 발송이 차단됐습니다. 수신 동의 상태를 확인해 주세요."
  if (code && ["1064", "2064", "2254", "3054", "3055"].includes(code)) return "스팸 차단으로 발송되지 않았습니다. 발신번호와 문자 내용을 확인해 주세요."
  if (code && ["1062", "2062", "3013", "3059", "3112", "3113"].includes(code)) return "발신번호에 문제가 있습니다. 솔라피에 등록한 발신번호와 사용 가능 여부를 확인해 주세요."
  if (code && ["1030", "2025", "2230"].includes(code)) return "발송 비용을 결제하지 못했습니다. 솔라피 잔액을 확인해 주세요."
  if (code === "1031") return "문자 길이가 발송 한도를 초과했습니다. 내용을 줄여 주세요."
  if (code === "1029") return "지원하지 않는 문자가 포함되어 있습니다. 특수문자와 이모지를 확인해 주세요."
  if (code === "1070") return "예약 발송이 취소됐습니다."
  if (state === "failed" && errorMessage?.includes("환경변수")) return "문자 발송 설정이 필요합니다. 운영 담당자에게 문의해 주세요."
  if (state === "failed" && errorMessage?.includes("발신번호 미등록")) return "등록되지 않은 발신번호입니다. 솔라피 발신번호 설정을 확인해 주세요."
  if (isFailure(state, code)) {
    return "문자 발송에 실패했습니다. 솔라피 발송 내역에서 사유를 확인해 주세요."
  }
  if (lookupFailed) return "솔라피에서 결과를 가져오지 못했습니다. 잠시 후 결과를 새로고침해 주세요."
  if (state === "pending") return "발송 요청을 처리하고 있습니다."
  return "발송 결과를 확인할 수 없습니다. 다시 보내기 전에 솔라피 발송 내역을 확인해 주세요."
}
