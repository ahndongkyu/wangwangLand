import { notFound } from "next/navigation"
import type { Metadata } from "next"

import { CatCard, getCat, listSimilarCats } from "@/features/cats"
import { AnimalDetail, animalStatusText } from "@/shared/components/animal-detail"
import { createClient } from "@/shared/lib/supabase/server"

export const revalidate = 60

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const cat = await getCat(id)
  if (!cat) return { title: "찾을 수 없는 아이" }
  const cover = cat.images[cat.thumbnail_index] ?? cat.images[0]
  const desc = cat.description ?? `${cat.name} · 왕왕랜드. ${animalStatusText(cat.status)}`
  return {
    title: cat.name,
    description: desc,
    openGraph: {
      title: `${cat.name} · 왕왕랜드`,
      description: desc,
      type: "article",
      images: cover ? [{ url: cover, width: 1200, height: 630, alt: cat.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${cat.name} · 왕왕랜드`,
      description: desc,
      images: cover ? [cover] : undefined,
    },
  }
}

export default async function CatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const cat = await getCat(id)

  if (!cat) notFound()

  const [similar, likedByUser] = await Promise.all([
    listSimilarCats({ id: cat.id, gender: cat.gender }, 4),
    (async () => {
      const supabase = await createClient()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return undefined
      const { data } = await supabase.rpc("check_cat_liked", { p_cat_id: cat.id })
      return data === true
    })(),
  ])

  return (
    <AnimalDetail kind="cat" animal={cat} likedByUser={likedByUser}>
      {similar.map((item) => <CatCard key={item.id} cat={item} />)}
    </AnimalDetail>
  )
}
