import fs from 'fs'
import path from 'path'

const REPO_URL = 'https://api.github.com/repos/Arikatsu/WutheringWaves_Data'
const RAW_URL = 'https://raw.githubusercontent.com/Arikatsu/WutheringWaves_Data/refs/heads'

const LANGUAGES = ['de', 'en', 'es', 'fr', 'ja', 'ko', 'pt', 'ru', 'th', 'zh-Hans', 'zh-Hant']

const FETCH_RETRIES = 4
const RETRY_DELAY_MS = 1000

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchJson(url: string): Promise<any> {
  for (let attempt = 1; attempt <= FETCH_RETRIES; attempt++) {
    try {
      console.log(`Fetching ${url}...`)
      const headers: Record<string, string> = { 'User-Agent': 'Node.js' }
      if (process.env.GITHUB_TOKEN) {
        headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`
      }
      const res = await fetch(url, { headers })
      if (!res.ok) {
        throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`)
      }
      return await res.json()
    } catch (e) {
      if (attempt === FETCH_RETRIES) throw e
      console.warn(`Retrying ${url} (attempt ${attempt}/${FETCH_RETRIES}):`, e)
      await sleep(RETRY_DELAY_MS * attempt)
    }
  }
}

async function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

function getChunkId(chunk_count: number, id: string): string {
  let hash = 5381
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) + hash + id.charCodeAt(i)
  }
  return Math.abs(hash % chunk_count)
    .toString(16)
    .padStart(2, '0')
}

async function optimizeMultiText(version: string, outDir: string) {
  // {lang: {Id:Content, Id:Content, ...}, lang: {Id:Content, ...}, ...}
  const allDicts: Record<string, Record<string, string>> = {}

  await Promise.all(
    LANGUAGES.map(async (lang) => {
      const dict: Record<string, string> = {}
      const chunks = ['multi_text', 'multi_text_1sthalf', 'multi_text_2ndhalf']

      for (const chunk of chunks) {
        const url = `${RAW_URL}/${version}/Textmaps/${lang}/${chunk}/MultiText.json`
        const data = await fetchJson(url)
        for (const item of data) {
          if (!item.Id) continue
          if (chunk === 'multi_text' && item.RedirectDbIndex === 1) continue

          dict[item.Id] = item.Content
        }
      }

      allDicts[lang] = dict
      const multitextDir = path.join(outDir, 'multitext')
      await ensureDir(multitextDir)
      const outFile = path.join(multitextDir, `multitext_${lang}.json`)
      fs.writeFileSync(outFile, JSON.stringify(dict))
      console.log(`Saved ${outFile} (Keys: ${Object.keys(dict).length})`)
    }),
  )

  // chunks based on id
  console.log('Generating chunked translation files...')
  const chunkDir = path.join(outDir, 'multitext', 'multitext_chunks')
  await ensureDir(chunkDir)

  const allIds = new Set<string>()
  for (const lang of LANGUAGES) {
    for (const id of Object.keys(allDicts[lang])) {
      allIds.add(id)
    }
  }

  const chunksData: Record<string, Record<string, Record<string, string>>> = {}

  for (const id of allIds) {
    const chunkId = getChunkId(64, id)
    if (!chunksData[chunkId]) {
      chunksData[chunkId] = {}
    }

    const translationGroup: Record<string, string> = {}
    for (const lang of LANGUAGES) {
      if (allDicts[lang][id] !== undefined) {
        translationGroup[lang] = allDicts[lang][id]
      }
    }
    chunksData[chunkId][id] = translationGroup
  }

  for (const [chunkId, data] of Object.entries(chunksData)) {
    const chunkFile = path.join(chunkDir, `chunk_${chunkId}.json`)
    fs.writeFileSync(chunkFile, JSON.stringify(data))
  }
  console.log(`Saved ${Object.keys(chunksData).length} chunk files to multitext_chunks/`)
}

async function optimizeFlowState(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/flowState/flowstate.json`

  // convert list of dict to dict (key: StateKey, value: the remaining key-value pairs)
  try {
    const data = await fetchJson(url)
    const optimized = data.reduce((acc: any, currentItem: any) => {
      const { StateKey, ...theRest } = currentItem
      acc[StateKey] = theRest
      return acc
    }, {})

    // chunks based on FlowListName
    console.log('Generating chunked flowstate files...')
    const chunkDir = path.join(outDir, 'flowstate', 'flowstate_chunks')
    await ensureDir(chunkDir)

    const chunksData: Record<string, Record<string, any>> = {}

    for (const [stateKey, stateData] of Object.entries(optimized)) {
      // get FlowListName
      // find two "_x" parts anchored to the end of the string ($), remove them
      const flowListName = stateKey.replace(/(_[^_]+){2}$/, '')

      const chunkId = getChunkId(64, flowListName)
      if (!chunksData[chunkId]) {
        chunksData[chunkId] = {}
      }

      chunksData[chunkId][stateKey] = stateData
    }

    for (const [chunkId, chunkContent] of Object.entries(chunksData)) {
      const chunkFile = path.join(chunkDir, `chunk_${chunkId}.json`)
      fs.writeFileSync(chunkFile, JSON.stringify(chunkContent))
    }
    console.log(`Saved ${Object.keys(chunksData).length} chunk files to flowstate_chunks/`)
  } catch (e) {
    console.warn(e)
    throw e
  }
}

async function optimizePlotHandbook(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/PlotHandBook/plothandbookconfig.json`
  try {
    const data = await fetchJson(url)

    // strip down plothandbook
    // convert list of dict to dict (key: QuestId, value: value of parsedData)
    const optimized = data.reduce((acc: any, item: any) => {
      let parsedData = []
      try {
        if (item.Data) {
          const raw = JSON.parse(item.Data)
          parsedData = raw.map((r: any) => ({
            TidTip: r.TidTip,
            Flow: {
              FlowListName: r.Flow?.FlowListName,
              FlowId: r.Flow?.FlowId,
              StateId: r.Flow?.StateId,
            },
          }))
        }
      } catch (e) {
        console.warn(e)
      }

      acc[item.QuestId] = parsedData
      return acc
    }, {})

    const outFile = path.join(outDir, 'plothandbook.json')
    fs.writeFileSync(outFile, JSON.stringify(optimized))
    console.log(`Saved ${outFile}`)
  } catch (e) {
    console.warn(`Failed to process PlotHandbook:`, e)
    throw e
  }
}

async function optimizeQuestData(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/QuestData/questdata.json`

  // convert list of dict to dict (key: QuestId, value: value of Data key)
  try {
    const data = await fetchJson(url)
    const optimized = data.reduce((acc: any, currentItem: any) => {
      const { QuestId, Data } = currentItem
      acc[QuestId] = Data
      return acc
    }, {})

    const outFile = path.join(outDir, 'questdata.json')
    fs.writeFileSync(outFile, JSON.stringify(optimized))
    console.log(`Saved ${outFile}`)
  } catch (e) {
    console.warn('Failed to process QuestData: ', e)
    throw e
  }
}

async function optimizeQuestNodeData(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/QuestNodeData/questnodedata.json`

  // convert list of dict to dict (key: Key, value: value of Data key)
  try {
    const data = await fetchJson(url)
    const optimized = data.reduce((acc: any, currentItem: any) => {
      const { Key, Data } = currentItem
      acc[Key] = Data
      return acc
    }, {})

    const outFile = path.join(outDir, 'questnodedata.json')
    fs.writeFileSync(outFile, JSON.stringify(optimized))
    console.log(`Saved ${outFile}`)
  } catch (e) {
    console.warn('Failed to process QuestNodeData: ', e)
    throw e
  }
}

// Convert Id to key: FlowListName, value: array of DungeonId values used by the FlowListName's FlowIds
async function optimizeFlowData(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/flow/flow.json`

  try {
    const data = await fetchJson(url)
    const optimized = data.reduce((acc: any, currentItem: any) => {
      const { Id, DungeonId } = currentItem
      const flowListName = Id.replace(/(_[^_]+)$/, '')

      if (!acc[flowListName]) acc[flowListName] = []
      if (!acc[flowListName].includes(DungeonId)) acc[flowListName].push(DungeonId)
      return acc
    }, {})

    const outFile = path.join(outDir, 'flow.json')
    fs.writeFileSync(outFile, JSON.stringify(optimized))
    console.log(`Saved ${outFile} (Keys: ${Object.keys(optimized).length})`)
  } catch (e) {
    console.warn('Failed to process flow: ', e)
    throw e
  }
}

// { FlowListName: [[FlowId, StateId], ...] }
async function optimizeSolarSchoolFlow(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/SolarSchool/solarschoolflow.json`

  try {
    const data = await fetchJson(url)

    const optimized = data.reduce((acc: any, currentItem: any) => {
      const { FlowListName, FlowId, StateId } = currentItem

      if (!acc[FlowListName]) acc[FlowListName] = []
      acc[FlowListName].push([FlowId, StateId])
      return acc
    }, {})

    const outFile = path.join(outDir, 'solarschoolflow.json')
    fs.writeFileSync(outFile, JSON.stringify(optimized))
    console.log(`Saved ${outFile} (Lists: ${Object.keys(optimized).length})`)
  } catch (e) {
    console.warn('Failed to process SolarSchool flow: ', e)
    throw e
  }
}

// array of DungeonId values
async function optimizeDungeonPackInfo(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/DungeonPackInfo/dungeonpackinfo.json`

  try {
    const data = await fetchJson(url)
    const optimized = data.map((currentItem: any) => currentItem.DungeonId)

    const outFile = path.join(outDir, 'dungeonpackinfo.json')
    fs.writeFileSync(outFile, JSON.stringify(optimized))
    console.log(`Saved ${outFile} (Dungeons: ${optimized.length})`)
  } catch (e) {
    console.warn('Failed to process DungeonPackInfo: ', e)
    throw e
  }
}

// convert list of dict to dict (key: Id, value: relevant k-v pairs)
// Omitted if fileName = `vo_<Id>` and CheckGender = false
async function optimizePlotAudio(version: string, outDir: string) {
  const url = `${RAW_URL}/${version}/BinData/plot_audio/plotaudio.json`
  try {
    const data = await fetchJson(url)
    const optimized = data.reduce((acc: any, currentItem: any) => {
      const { Id, FileName, CheckGenderEn, CheckGenderJa, CheckGenderKo, CheckGenderZh } =
        currentItem

      const entry: any = {}
      if (FileName !== `vo_${Id}`) entry.FileName = FileName
      if (CheckGenderEn) entry.CheckGenderEn = true
      if (CheckGenderJa) entry.CheckGenderJa = true
      if (CheckGenderKo) entry.CheckGenderKo = true
      if (CheckGenderZh) entry.CheckGenderZh = true

      acc[Id] = entry
      return acc
    }, {})

    const outFile = path.join(outDir, 'plotaudio.json')
    fs.writeFileSync(outFile, JSON.stringify(optimized))
    console.log(`Saved ${outFile} (Keys: ${Object.keys(optimized).length})`)
  } catch (e) {
    console.warn('Failed to process plot_audio: ', e)
    throw e
  }
}

async function main() {
  console.log('Fetching latest version...')
  const versionRes = await fetch(REPO_URL)
  const versionData: any = await versionRes.json()
  const version = versionData.default_branch
  console.log(`Latest version: ${version}`)

  console.log('Fetching latest commit hash...')
  const commitRes = await fetch(
    `https://api.github.com/repos/Arikatsu/WutheringWaves_Data/commits/${version}`,
  )
  const commitData: any = await commitRes.json()
  const dataVersion = commitData.sha || Date.now().toString()
  console.log(`Latest commit hash: ${dataVersion}`)

  const outDir = path.join(process.cwd(), 'public', 'data')
  await ensureDir(outDir)
  fs.writeFileSync(path.join(outDir, '.gitignore'), '!*\n')
  fs.writeFileSync(path.join(outDir, 'version.json'), JSON.stringify({ version: dataVersion }))

  await Promise.all([
    optimizePlotHandbook(version, outDir),
    optimizeFlowState(version, outDir),
    optimizeMultiText(version, outDir),
    optimizeQuestData(version, outDir),
    optimizeQuestNodeData(version, outDir),
    optimizeFlowData(version, outDir),
    optimizeDungeonPackInfo(version, outDir),
    optimizeSolarSchoolFlow(version, outDir),
    optimizePlotAudio(version, outDir),
  ])

  console.log('All data optimized successfully!')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
