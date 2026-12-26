import { fetchData, fetchMultiTextDict, fetchFlowstateData, getQuestType } from '@/workers/dataFetcher'
import { getQuestStateKeys, interleaveMissingKeys } from '@/workers/dialogue/questProcessor'
import { printDialogues } from '@/workers/dialogue/dialoguePrinter'

export async function handleExtractDialogue(eventData: any) {
  const { questId, lang } = eventData
  const options = eventData.options

  // fetch PlotHandbook
  const plothbData = await fetchData('plothandbook')

  const { stateKeys, stateKeyTips, flowListNames } = await getQuestStateKeys(
    questId,
    plothbData,
    options.showMissingDialogue,
  )

  if (stateKeys.length === 0) {
    throw new Error(`No valid state keys found for QuestId ${questId}.`)
  }

  // fetch the chunk files for each flowListName
  const flowstateData = await fetchFlowstateData(flowListNames)

  // fetch Multitext Dict and Plot Audio
  const [multitextDict, plotAudioDict, questType] = await Promise.all([
    fetchMultiTextDict(lang || 'en'),
    fetchData('plotaudio'),
    getQuestType(questId),
  ])
  const questTypeName = multitextDict[`QuestType_${questType}_QuestTypeName`] || ''

  let finalKeys = stateKeys
  let unplacedKeys: string[] = []

  if (options.showMissingDialogue) {
    const missingKeys: string[] = []
    const stateKeysSet = new Set(stateKeys)

    for (const stateKey in flowstateData) {
      if (!stateKeysSet.has(stateKey)) {
        for (const fln of flowListNames) {
          if (stateKey.startsWith(`${fln}_`)) {
            missingKeys.push(stateKey)
            break
          }
        }
      }
    }

    const interleaved = interleaveMissingKeys(stateKeys, missingKeys)
    finalKeys = interleaved.stateKeysList
    unplacedKeys = interleaved.unplacedKeys
  }

  let finalOutput: any[] = printDialogues(
    finalKeys,
    stateKeyTips,
    flowstateData,
    multitextDict,
    plotAudioDict,
    options,
    questTypeName,
  )

  if (options.showMissingDialogue && unplacedKeys.length > 0) {
    finalOutput.push('')
    finalOutput.push('')
    finalOutput.push({
      type: 'missing-dialogue',
      content:
        '====================================================================================================',
    })
    finalOutput.push({
      type: 'missing-dialogue',
      content:
        'MISSING FROM EXTRACTED DATA (not referenced by this quest, different QuestId, or unrelated to the quest)',
    })
    finalOutput.push({
      type: 'missing-dialogue',
      content:
        '====================================================================================================',
    })
    finalOutput.push('')

    const missingOutput = printDialogues(
      unplacedKeys,
      {},
      flowstateData,
      multitextDict,
      plotAudioDict,
      options,
      questTypeName,
    )
    finalOutput = finalOutput.concat(missingOutput)
  }

  self.postMessage({
    status: 'success',
    data: finalOutput,
  })
}
