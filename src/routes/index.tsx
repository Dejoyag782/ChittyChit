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

    const assistantIndex = updatedMessages.length
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', content: '' },
    ])

    try {
      const res = await fetch('http://localhost:3001/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || 'tinyllama:latest',
          messages: updatedMessages,
          stream: true,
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
          } catch {}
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
    <main className="h-screen md:min-w-200 lg:max-w-200 max-w-full border rounded-2xl flex flex-col bg-[radial-gradient(circle,rgba(79,184,178,0.32),transparent_66%)]">
      
      {/* HEADER */}
      <div className="px-6 py-4 border-b bg-[rgba(79,184,178,0.32)] backdrop-blur rounded-t-2xl">
        <h1 className="text-xl font-semibold">Local AI Chat</h1>
      </div>

      {/* CHAT AREA */}
      <div className="flex-1 overflow-y-auto px-4 py-4 bg-gray-700/50">
        {messages.length === 0 && (
          <p className="text-sm text-gray-500">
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
                  ? 'bg-[rgba(28,199,156,0.32)] text-right'
                  : 'bg-[rgba(17,113,158,0.32)] shadow text-left'
              }`}
            >
              <div className="text-xs font-semibold mb-1">
                {m.role === 'user' ? 'You' : 'Assistant'}
              </div>
              {m.content}
            </div>
          </div>
        ))}

        {loading && (
          <p className="text-sm text-gray-500">Assistant is typing...</p>
        )}
      </div>

      {/* INPUT AREA */}
      <div className="p-4 border-t bg-[rgba(79,184,178,0.32)] flex gap-3 rounded-b-2xl">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Type a message..."
          className="flex-1 rounded-full border px-5 py-2 text-sm outline-none"
        />
        <button
          onClick={sendMessage}
          className="rounded-full bg-teal-300 px-5 py-2 text-sm font-semibold hover:bg-teal-400"
        >
          Send
        </button>
      </div>
    </main>
  )
}
