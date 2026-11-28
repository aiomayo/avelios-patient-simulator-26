import { INSTRUMENTS } from '~engine/config/instruments'
import type { InstrumentId, Reading } from '~engine/schemas/instrument'

export function useInstruments(caseId: string) {
  const store = useInterviewStore()
  const toast = useToast()

  async function measure(instrument: InstrumentId) {
    if (store.phase !== 'live' || store.measuring !== null) return
    if (store.readings.some((reading) => reading.instrument === instrument)) return

    const measureMs = INSTRUMENTS.find((entry) => entry.id === instrument)?.measureMs ?? 0
    store.beginMeasure(instrument)
    try {
      const [reading] = await Promise.all([
        $fetch<Reading>(`/api/cases/${caseId}/measure`, { method: 'POST', body: { instrument } }),
        new Promise<void>((resolve) => setTimeout(resolve, measureMs)),
      ])
      store.recordReading(reading)
    } catch {
      store.cancelMeasure(instrument)
      toast.add({
        title: 'Measurement failed',
        description: 'Check the connection and try again.',
        color: 'error',
      })
    }
  }

  return { measure }
}
