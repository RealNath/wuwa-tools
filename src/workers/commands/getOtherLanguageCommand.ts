import { fetchMultiTextDict, getMultiTextContent } from '@/workers/dataFetcher'

export async function handleGetOtherLanguage(eventData: any) {
  const { input, lang } = eventData
  const multiText = await fetchMultiTextDict(lang || 'en')

  const ids: string[] = []
  for (const [id, content] of Object.entries(multiText)) {
    if (content.toLowerCase() === input.toLowerCase()) {
      ids.push(id)
    }
  }
  console.log(`Found ${ids.length} matching IDs`)

  const wikiTexts = []
  for (const id of ids) {
    wikiTexts.push({
      id: id,
      wikiText: 'Loading data...',
    })
  }

  // Sort by ID
  wikiTexts.sort((a, b) => a.id.localeCompare(b.id))

  self.postMessage({
    status: 'success',
    data: wikiTexts,
  })
}

export async function handleGetOtherLanguageById(eventData: any) {
  const { id } = eventData

  const itemData = await getMultiTextContent(id, 'all')

  const dict = {
    en: itemData['en'] || '',
    'zh-Hans': itemData['zh-Hans'] || '',
    'zh-Hant': itemData['zh-Hant'] || '',
    ja: itemData['ja'] || '',
    ko: itemData['ko'] || '',
    fr: itemData['fr'] || '',
    de: itemData['de'] || '',
    es: itemData['es'] || '',
    th: itemData['th'] || '',
    pt: itemData['pt'] || '',
    ru: itemData['ru'] || '',
  }

  self.postMessage({
    status: 'success',
    command: 'get_other_language_by_id',
    id: id,
    data: [
      '{{Other Languages',
      `|en   = ${dict['en']}`,
      `|zhs  = ${dict['zh-Hans']}`,
      `|zht  = ${dict['zh-Hant']}`,
      `|ja   = ${dict['ja']}`,
      `|ko   = ${dict['ko']}`,
      `|fr   = ${dict['fr']}`,
      `|de   = ${dict['de']}`,
      `|es   = ${dict['es']}`,
      `|th   = ${dict['th']}`,
      `|pt   = ${dict['pt']}`,
      `|ru   = ${dict['ru']}`,
      '}}',
    ].join('\n'),
  })
}
