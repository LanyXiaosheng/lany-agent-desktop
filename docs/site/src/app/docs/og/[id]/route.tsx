import { createDocsOgImage } from '@/lib/docs-og-image'
import { decodeDocSlug, encodeDocSlug } from '@/lib/docs-metadata'
import { source } from '@/lib/source'

export const runtime = 'nodejs'
export const dynamicParams = false

export function generateStaticParams() {
  return source.generateParams().map(({ slug }) => ({
    id: encodeDocSlug(slug)
  }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const page = source.getPage(decodeDocSlug(id))

  if (!page) {
    return createDocsOgImage({ title: 'Documentation', url: '/docs' })
  }

  return createDocsOgImage({
    title: page.data.title,
    url: page.url
  })
}
