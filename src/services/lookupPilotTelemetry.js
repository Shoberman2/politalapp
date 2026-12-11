let collector

function loadCollector() {
  collector ??= new Promise(resolve => {
    // The collector has its own fixed URL and sees neither the parent
    // document's URL nor its referrer. Ordinary page analytics stay separate.
    const frame = document.createElement('iframe')
    frame.title = 'Lookup study measurement'
    frame.hidden = true
    frame.referrerPolicy = 'no-referrer'
    frame.src = '/lookup-pilot-analytics.html'
    frame.addEventListener('load', () => {
      const target = frame.contentWindow
      if (typeof target?.va === 'function') resolve(target)
      else {
        collector = undefined
        frame.remove()
        resolve(null)
      }
    }, { once: true })
    document.body.append(frame)
  })
  return collector
}

export function sendLookupPilotEvent(name, data) {
  void loadCollector()
    .then(target => target?.va('event', { name, data }))
    .catch(() => {})
}
