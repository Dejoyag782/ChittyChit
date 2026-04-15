import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'

type Message = {
  role: 'user' | 'assistant'
  content: string
}

export const Route = createFileRoute('/')({
  component: App,
})

function App() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const sendMessage = async () => {
    if (!input.trim()) return

    const updatedMessages: Message[] = [
      ...messages,
      { role: 'user', content: input },
    ]

    setMessages(updatedMessages)
    setInput('')
    setLoading(true)

    // add a placeholder assistant message
    const assistantIndex = updatedMessages.length
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', content: '' },
    ])

    try {
      const res = await fetch('http://localhost:3001/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'tinyllama:latest',
          messages: updatedMessages,
          stream: true, // 👈 important
        }),
      })

      if (!res.body) throw new Error('No response body')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()

      let done = false
      let buffer = ''

      while (!done) {
        const { value, done: doneReading } = await reader.read()
        done = doneReading

        buffer += decoder.decode(value, { stream: true })

        // Ollama sends JSON lines
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.trim()) continue

          try {
            const json = JSON.parse(line)

            const token = json.message?.content
            if (token) {
              setMessages((prev) => {
                const copy = [...prev]
                copy[copy.length - 1] = {
                  role: 'assistant',
                  content: copy[copy.length - 1].content + token,
                }
                return copy
              })
            }
          } catch (e) {
            // ignore partial JSON
          }
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Error: cannot connect to the local chat server.',
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page-wrap px-4 pb-8 pt-14">
      <section className="island-shell rise-in min-h-full relative overflow-hidden rounded-4xl px-6 py-10 sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(79,184,178,0.32),transparent_66%)]" />
        <div className="pointer-events-none absolute -bottom-20 -right-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(47,106,74,0.18),transparent_66%)]" />

        <p className="island-kicker mb-3">Local AI Chat</p>
        <h1 className="display-title mb-5 max-w-3xl text-4xl font-bold tracking-tight text-[var(--sea-ink)] sm:text-5xl">
          Talk to your local model
        </h1>

        {/* CHAT BOX */}
        <div className="mb-6 h-[100vh] overflow-y-auto rounded-xl border border-[rgba(50,143,151,0.25)] bg-white/40 p-4 backdrop-blur">
          {messages.length === 0 && (
            <p className="text-sm text-[var(--sea-ink-soft)]">
              Start a conversation with your local Ollama model.
            </p>
          )}

          {messages.map((m, i) => (
            <div
              key={i}
              className={`mb-3 flex ${
                m.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-[75%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[rgba(79,184,178,0.25)] text-right'
                    : 'bg-white/40 text-left'
                }`}
              >
                <div
                  className={`mb-1 text-xs font-semibold ${
                    m.role === 'user'
                      ? 'text-[var(--lagoon-deep)] text-right'
                      : 'text-[var(--sea-ink)]'
                  }`}
                >
                  {m.role === 'user' ? 'You' : 'Assistant'}
                </div>

                {m.content}
              </div>
            </div>
          ))}

          {loading && (
            <p className="text-sm text-[var(--sea-ink-soft)]">
              Assistant is typing...
            </p>
          )}
        </div>

        {/* INPUT */}
        <div className="flex gap-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Type a message..."
            className="flex-1 rounded-full border border-[rgba(50,143,151,0.3)] bg-white/60 px-5 py-2 text-sm outline-none backdrop-blur"
          />
          <button
            onClick={sendMessage}
            className="rounded-full bg-[rgba(79,184,178,0.2)] px-5 py-2 text-sm font-semibold text-[var(--sea-ink)] transition hover:-translate-y-0.5 hover:bg-[rgba(79,184,178,0.3)]"
          >
            Send
          </button>
        </div>
      </section>
    </main>
  )
}
