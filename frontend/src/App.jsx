
import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkMath from 'remark-math'
import remarkGfm from 'remark-gfm'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import './App.css'

// Backend URL
const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function formatMath(text) {
  return text
    .replace(/<br\s*\/?>/gi, ' • ')
    .replace(/\\\(/g, '$')
    .replace(/\\\)/g, '$')
    .replace(/\\\[/g, '$$')
    .replace(/\\\]/g, '$$')
}

function formatTime(timestamp) {
  if (!timestamp) {
    return ''
  }

  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  })
}

function App() {
  const [chats, setChats] = useState(() => {
    try {
      const savedChats = localStorage.getItem('smart-ai-chats')

      if (savedChats) {
        return JSON.parse(savedChats)
      }
    } catch (error) {
      console.error('Could not load chat history:', error)
    }

    return []
  })

  const [activeChatId, setActiveChatId] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedMessageId, setCopiedMessageId] = useState(null)

  const messagesEndRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('smart-ai-chats', JSON.stringify(chats))
  }, [chats])

  const activeChat = chats.find(
    (chat) => chat.id === activeChatId
  )

  const messages = activeChat ? activeChat.messages : []

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'end'
      })
    }
  }, [messages, loading, activeChatId])

  async function copyResponse(text, messageId) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedMessageId(messageId)
    } catch (error) {
      console.error('Could not copy response:', error)
      alert('Unable to copy. Please try again.')
    }
  }

  function createNewChat() {
    setActiveChatId(null)
    setMessage('')
    setCopiedMessageId(null)
  }

  function deleteChat(chatId) {
    const updatedChats = chats.filter(
      (chat) => chat.id !== chatId
    )

    setChats(updatedChats)

    if (activeChatId === chatId) {
      setActiveChatId(null)
    }
  }

  async function handleSend() {
    if (message.trim() === '' || loading) {
      return
    }

    const userMessage = message.trim()
    const chatId = activeChatId || Date.now()

    const userMessageObject = {
      role: 'user',
      text: userMessage,
      timestamp: new Date().toISOString()
    }

    const existingChat = chats.find(
      (chat) => chat.id === chatId
    )

    let updatedChats

    if (existingChat) {
      updatedChats = chats.map((chat) => {
        if (chat.id === chatId) {
          return {
            ...chat,
            messages: [...chat.messages, userMessageObject]
          }
        }

        return chat
      })
    } else {
      const newChat = {
        id: chatId,
        title: userMessage.slice(0, 35),
        messages: [userMessageObject]
      }

      updatedChats = [newChat, ...chats]
    }

    setChats(updatedChats)
    setActiveChatId(chatId)
    setMessage('')
    setLoading(true)
    setCopiedMessageId(null)

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: userMessage
        })
      })

      if (!response.ok) {
        throw new Error('The server could not process your request.')
      }

      const data = await response.json()

      const assistantMessage = {
        role: 'assistant',
        text: data.response,
        timestamp: new Date().toISOString()
      }

      setChats((previousChats) =>
        previousChats.map((chat) => {
          if (chat.id === chatId) {
            return {
              ...chat,
              messages: [...chat.messages, assistantMessage]
            }
          }

          return chat
        })
      )
    } catch (error) {
      console.error('Chat error:', error)

      setChats((previousChats) =>
        previousChats.map((chat) => {
          if (chat.id === chatId) {
            return {
              ...chat,
              messages: [
                ...chat.messages,
                {
                  role: 'assistant',
                  text: 'Sorry, I could not connect to the AI server. Please check whether your backend is running and try again.',
                  timestamp: new Date().toISOString()
                }
              ]
            }
          }

          return chat
        })
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">✦</div>
          <h2>Smart AI Agent</h2>
        </div>

        <button className="new-chat" onClick={createNewChat}>
          + New Chat
        </button>

        <div className="history-section">
          <p className="history-heading">RECENT CHATS</p>

          {chats.length === 0 && (
            <p className="empty-history">No conversations yet</p>
          )}

          {chats.map((chat) => (
            <div
              className={
                activeChatId === chat.id
                  ? 'history-item active'
                  : 'history-item'
              }
              key={chat.id}
            >
              <button
                className="history-title"
                onClick={() => setActiveChatId(chat.id)}
              >
                <span>◉</span>
                {chat.title}
              </button>

              <button
                className="delete-chat"
                onClick={() => deleteChat(chat.id)}
                title="Delete conversation"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <p>Powered by Groq AI</p>
          <span>Smart • Fast • Helpful</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <h3>AI Assistant</h3>

          <div className="status">
            <span className="status-dot"></span>
            Ready to help
          </div>
        </header>

        <section className="chat-area">
          {messages.length === 0 && (
            <div className="welcome">
              <div className="welcome-icon">✦</div>

              <h1>What can I help you with?</h1>

              <p>
                Ask me questions, solve calculations, or search
                the web. I'm here to help.
              </p>

              <div className="suggestions">
                <button
                  onClick={() =>
                    setMessage('What is Artificial Intelligence?')
                  }
                >
                  Explain Artificial Intelligence
                </button>

                <button
                  onClick={() => setMessage('Calculate 125 * 8 + 50')}
                >
                  Solve a calculation
                </button>

                <button
                  onClick={() =>
                    setMessage('Search for the latest AI trends')
                  }
                >
                  Search the web
                </button>
              </div>
            </div>
          )}

          <div className="messages">
            {messages.map((item, index) => {
              const messageId = activeChatId + '-' + index

              return (
                <div
                  className={'message ' + item.role + '-message'}
                  key={messageId}
                >
                  <div className="avatar">
                    {item.role === 'user' ? 'Y' : '✦'}
                  </div>

                  <div className="message-text">
                    {item.role === 'assistant' ? (
                      <>
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm, remarkMath]}
                          rehypePlugins={[rehypeKatex]}
                          components={{
                            table({ children }) {
                              return (
                                <div className="markdown-table-wrapper">
                                  <table>{children}</table>
                                </div>
                              )
                            }
                          }}
                        >
                          {formatMath(item.text)}
                        </ReactMarkdown>

                        <div className="message-meta">
                          <span className="message-time">
                            {formatTime(item.timestamp)}
                          </span>

                          <button
                            className="copy-button"
                            onClick={() =>
                              copyResponse(item.text, messageId)
                            }
                          >
                            {copiedMessageId === messageId
                              ? '✓ Copied'
                              : '▢ Copy'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        {item.text}

                        <div className="message-time">
                          {formatTime(item.timestamp)}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )
            })}

            {loading && (
              <div className="message assistant-message">
                <div className="avatar">✦</div>
                <div className="message-text">Thinking...</div>
              </div>
            )}

            <div ref={messagesEndRef}></div>
          </div>
        </section>

        <div className="input-container">
          <div className="input-box">
            <input
              type="text"
              placeholder="Message your AI assistant..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleSend()
                }
              }}
              disabled={loading}
            />

            <button
              className="send-button"
              onClick={handleSend}
              disabled={loading}
            >
              ↑
            </button>
          </div>

          <p className="disclaimer">
            Smart AI Agent can make mistakes. Verify important information.
          </p>
        </div>
      </main>
    </div>
  )
}

export default App
