import { trials, type Settings, type Trial } from './engine/experiment'
self.onmessage = (event: MessageEvent<Settings>) => {
  let batch: Trial[] = []
  for (const row of trials(event.data)) {
    batch.push(row)
    if (batch.length === 32) {
      self.postMessage({ batch })
      batch = []
    }
  }
  self.postMessage({ batch, done: true })
}
