import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getDocuments, getProjects, uploadDocument, Project, RequirementDocument } from '../services/api'
import './DocumentsPage.css'

function DocumentsPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null)
  const [documents, setDocuments] = useState<RequirementDocument[]>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)

  useEffect(() => {
    loadProjects()
  }, [])

  useEffect(() => {
    if (selectedProjectId) {
      loadDocuments(selectedProjectId)
    } else {
      loadAllDocuments()
    }
  }, [selectedProjectId])

  const loadProjects = async () => {
    try {
      const data = await getProjects()
      setProjects(data)
      if (data.length > 0 && !selectedProjectId) {
        setSelectedProjectId(data[0].id)
      }
    } catch (error) {
      console.error('加载项目失败:', error)
    }
  }

  const loadAllDocuments = async () => {
    setLoading(true)
    try {
      const data = await getDocuments()
      setDocuments(data)
    } catch (error) {
      console.error('加载文档失败:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadDocuments = async (projectId: number) => {
    setLoading(true)
    try {
      const data = await getDocuments(projectId)
      setDocuments(data)
    } catch (error) {
      console.error('加载文档失败:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.name.match(/\.(doc|docx)$/i)) {
      alert('只支持 .doc 或 .docx 格式')
      return
    }

    if (!selectedProjectId) {
      alert('请先选择项目')
      return
    }

    setUploading(true)
    try {
      await uploadDocument(file, selectedProjectId)
      alert('文档上传成功')
      setShowUploadModal(false)
      if (selectedProjectId) {
        loadDocuments(selectedProjectId)
      } else {
        loadAllDocuments()
      }
    } catch (error: any) {
      alert('上传失败: ' + (error.response?.data?.detail || error.message))
    } finally {
      setUploading(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleDocumentClick = (documentId: number) => {
    navigate(`/documents/${documentId}`)
  }

  return (
    <div className="documents-container">
      <header className="documents-header">
        <div className="header-left">
          <h1>需求文档管理</h1>
          <nav className="main-nav">
            <button
              onClick={() => navigate('/welcome')}
              className="nav-button"
            >
              首页
            </button>
          </nav>
        </div>
        <div className="header-actions">
          <span className="user-info">欢迎, {user?.username}</span>
          <button onClick={() => setShowUploadModal(true)} className="upload-button">
            上传文档
          </button>
          <button onClick={handleLogout} className="logout-button">
            退出登录
          </button>
        </div>
      </header>

      <main className="documents-content">
        <aside className="sidebar">
          <div className="filter-section">
            <h3>项目筛选</h3>
            <div className="project-filter">
              <button
                className={selectedProjectId === null ? 'active' : ''}
                onClick={() => setSelectedProjectId(null)}
              >
                全部项目
              </button>
              {projects.map((project) => (
                <button
                  key={project.id}
                  className={selectedProjectId === project.id ? 'active' : ''}
                  onClick={() => setSelectedProjectId(project.id)}
                >
                  {project.name}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="documents-list">
          <div className="list-header">
            <h2>
              {selectedProjectId
                ? `项目: ${projects.find((p) => p.id === selectedProjectId)?.name || ''}`
                : '全部需求文档'}
            </h2>
          </div>

          {loading ? (
            <div className="loading">加载中...</div>
          ) : documents.length === 0 ? (
            <div className="empty-state">
              <p>暂无需求文档</p>
              <button onClick={() => setShowUploadModal(true)} className="upload-button">
                上传第一个文档
              </button>
            </div>
          ) : (
            <div className="documents-grid">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="document-card"
                  onClick={() => handleDocumentClick(doc.id)}
                >
                  <h3>{doc.title}</h3>
                  <p className="document-meta">
                    {doc.original_filename && (
                      <span className="filename">文件名: {doc.original_filename}</span>
                    )}
                  </p>
                  <p className="document-date">
                    创建时间: {new Date(doc.created_at).toLocaleString('zh-CN')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {showUploadModal && (
        <div className="modal-overlay" onClick={() => setShowUploadModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>上传需求文档</h3>
            {projects.length === 0 ? (
              <p>请先创建项目</p>
            ) : (
              <>
                <div className="form-group">
                  <label>选择项目:</label>
                  <select
                    value={selectedProjectId || ''}
                    onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                  >
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>选择文件 (.doc 或 .docx):</label>
                  <input
                    type="file"
                    accept=".doc,.docx"
                    onChange={handleFileUpload}
                    disabled={uploading}
                  />
                </div>
                {uploading && <p>上传中...</p>}
              </>
            )}
            <button onClick={() => setShowUploadModal(false)} className="close-button">
              关闭
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default DocumentsPage
