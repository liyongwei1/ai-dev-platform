import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import {
  getDocument,
  getDocumentHistory,
  getDocumentSuggestions,
  generateSuggestions,
  RequirementDocument,
  DocumentHistory,
  AISuggestion,
} from '../services/api'
import './DocumentDetailPage.css'

function DocumentDetailPage() {
  const { documentId } = useParams<{ documentId: string }>()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [document, setDocument] = useState<RequirementDocument | null>(null)
  const [history, setHistory] = useState<DocumentHistory[]>([])
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([])
  const [loading, setLoading] = useState(true)
  const [generatingSuggestions, setGeneratingSuggestions] = useState(false)
  const [activeTab, setActiveTab] = useState<'history' | 'suggestions'>('history')

  useEffect(() => {
    if (documentId) {
      loadDocumentData()
    }
  }, [documentId])

  const loadDocumentData = async () => {
    if (!documentId) return

    setLoading(true)
    try {
      const [doc, hist, sugg] = await Promise.all([
        getDocument(Number(documentId)),
        getDocumentHistory(Number(documentId)),
        getDocumentSuggestions(Number(documentId)),
      ])
      setDocument(doc)
      setHistory(hist)
      setSuggestions(sugg)
    } catch (error) {
      console.error('加载文档数据失败:', error)
      alert('加载文档失败')
      navigate('/documents')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateSuggestions = async () => {
    if (!documentId) return

    setGeneratingSuggestions(true)
    try {
      const newSuggestions = await generateSuggestions(Number(documentId))
      setSuggestions([...newSuggestions, ...suggestions])
      setActiveTab('suggestions')
    } catch (error: any) {
      alert('生成建议失败: ' + (error.response?.data?.detail || error.message))
    } finally {
      setGeneratingSuggestions(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const parseContent = (content: string | null) => {
    if (!content) return null
    try {
      return JSON.parse(content)
    } catch {
      return null
    }
  }

  if (loading) {
    return (
      <div className="document-detail-container">
        <div className="loading">加载中...</div>
      </div>
    )
  }

  if (!document) {
    return (
      <div className="document-detail-container">
        <div className="error">文档不存在</div>
      </div>
    )
  }

  const parsedContent = parseContent(document.parsed_content)

  return (
    <div className="document-detail-container">
      <header className="document-header">
        <div className="header-left">
          <h1>AI Dev Platform</h1>
          <nav className="main-nav">
            <button
              onClick={() => navigate('/welcome')}
              className="nav-button"
            >
              首页
            </button>
            <button
              onClick={() => navigate('/documents')}
              className="nav-button"
            >
              需求文档
            </button>
          </nav>
          <button onClick={() => navigate('/documents')} className="back-button">
            ← 返回列表
          </button>
          <h2 className="document-title">{document.title}</h2>
        </div>
        <div className="header-actions">
          <span className="user-info">欢迎, {user?.username}</span>
          <button onClick={handleLogout} className="logout-button">
            退出登录
          </button>
        </div>
      </header>

      <main className="document-main">
        <section className="document-content">
          <div className="content-header">
            <h2>文档内容</h2>
            <div className="document-meta-info">
              <span>创建时间: {new Date(document.created_at).toLocaleString('zh-CN')}</span>
              {document.original_filename && (
                <span>文件名: {document.original_filename}</span>
              )}
            </div>
          </div>

          <div className="content-body">
            {parsedContent ? (
              <div className="parsed-content">
                <h3>{parsedContent.title || document.title}</h3>
                {parsedContent.summary && (
                  <div className="section">
                    <h4>摘要</h4>
                    <p>{parsedContent.summary}</p>
                  </div>
                )}
                {parsedContent.sections && parsedContent.sections.length > 0 && (
                  <div className="sections">
                    {parsedContent.sections.map((section: any, index: number) => (
                      <div key={index} className="section">
                        <h4>{section.title || `章节 ${index + 1}`}</h4>
                        {section.content && <p>{section.content}</p>}
                        {section.requirements && section.requirements.length > 0 && (
                          <ul>
                            {section.requirements.map((req: string, reqIndex: number) => (
                              <li key={reqIndex}>{req}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {parsedContent.stakeholders && parsedContent.stakeholders.length > 0 && (
                  <div className="section">
                    <h4>相关方</h4>
                    <ul>
                      {parsedContent.stakeholders.map((stakeholder: string, index: number) => (
                        <li key={index}>{stakeholder}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {parsedContent.timeline && (
                  <div className="section">
                    <h4>时间线</h4>
                    <p>{parsedContent.timeline}</p>
                  </div>
                )}
                {parsedContent.status && (
                  <div className="section">
                    <h4>状态</h4>
                    <span className="status-badge">{parsedContent.status}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="raw-content">
                <pre>{document.content || '无内容'}</pre>
              </div>
            )}
          </div>
        </section>

        <aside className="document-sidebar">
          <div className="sidebar-tabs">
            <button
              className={activeTab === 'history' ? 'active' : ''}
              onClick={() => setActiveTab('history')}
            >
              历史记录
            </button>
            <button
              className={activeTab === 'suggestions' ? 'active' : ''}
              onClick={() => setActiveTab('suggestions')}
            >
              AI建议
            </button>
          </div>

          <div className="sidebar-content">
            {activeTab === 'history' ? (
              <div className="history-panel">
                <h3>改动历史</h3>
                {history.length === 0 ? (
                  <p className="empty-text">暂无历史记录</p>
                ) : (
                  <div className="history-list">
                    {history.map((item) => (
                      <div key={item.id} className="history-item">
                        <div className="history-header">
                          <span className="action-badge">{item.action}</span>
                          <span className="history-date">
                            {new Date(item.created_at).toLocaleString('zh-CN')}
                          </span>
                        </div>
                        {item.new_content && (
                          <div className="history-content">
                            <strong>新内容:</strong>
                            <p>{item.new_content.substring(0, 200)}...</p>
                          </div>
                        )}
                        {item.old_content && (
                          <div className="history-content old">
                            <strong>旧内容:</strong>
                            <p>{item.old_content.substring(0, 200)}...</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="suggestions-panel">
                <div className="suggestions-header">
                  <h3>AI建议</h3>
                  <button
                    onClick={handleGenerateSuggestions}
                    disabled={generatingSuggestions}
                    className="generate-button"
                  >
                    {generatingSuggestions ? '生成中...' : '生成新建议'}
                  </button>
                </div>
                {suggestions.length === 0 ? (
                  <div className="empty-suggestions">
                    <p>暂无AI建议</p>
                    <button
                      onClick={handleGenerateSuggestions}
                      disabled={generatingSuggestions}
                      className="generate-button"
                    >
                      {generatingSuggestions ? '生成中...' : '生成建议'}
                    </button>
                  </div>
                ) : (
                  <div className="suggestions-list">
                    {suggestions.map((suggestion) => (
                      <div key={suggestion.id} className="suggestion-item">
                        <div className="suggestion-header">
                          {suggestion.section && (
                            <span className="section-tag">{suggestion.section}</span>
                          )}
                          <span className="suggestion-date">
                            {new Date(suggestion.created_at).toLocaleString('zh-CN')}
                          </span>
                        </div>
                        <p className="suggestion-text">{suggestion.suggestion}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  )
}

export default DocumentDetailPage
