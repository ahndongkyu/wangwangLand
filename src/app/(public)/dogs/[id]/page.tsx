import { notFound } from "next/navigation"
import type { Metadata } from "next"

import { DogCard, getDog, listSimilarDogs } from "@/features/dogs"
import { AnimalDetail, animalStatusText } from "@/shared/components/animal-detail"
import { createClient } from "@/shared/lib/supabase/server"

export const revalidate = 60

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const dog = await getDog(id)
  if (!dog) return { title: "찾을 수 없는 아이" }
  const cover = dog.images[dog.thumbnail_index] ?? dog.images[0]
  const desc = dog.description ?? `${dog.name} · 왕왕랜드. ${animalStatusText(dog.status)}`
  return {
    title: dog.name,
    description: desc,
    openGraph: {
      title: `${dog.name} · 왕왕랜드`,
      description: desc,
      type: "article",
      images: cover ? [{ url: cover, width: 1200, height: 630, alt: dog.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${dog.name} · 왕왕랜드`,
      description: desc,
      images: cover ? [cover] : undefined,
    },
  }
}

export default async function DogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const dog = await getDog(id)

  if (!dog) notFound()

  const [similar, likedByUser] = await Promise.all([
    listSimilarDogs({ id: dog.id, size: dog.size, gender: dog.gender }, 4),
    (async () => {
      const supabase = await createClient()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return undefined
      const { data } = await supabase.rpc("check_dog_liked", { p_dog_id: dog.id })
      return data === true
    })(),
  ])

  return (
    <AnimalDetail kind="dog" animal={dog} likedByUser={likedByUser}>
      {similar.map((item) => <DogCard key={item.id} dog={item} />)}
    </AnimalDetail>
  )
}
