import axios from 'axios'

// API 基础 URL，浏览器始终使用 localhost（通过端口映射访问）
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
  },
})

// 请求拦截器：添加 token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器：处理错误
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export interface LoginResponse {
  access_token: string
  token_type: string
}

export interface User {
  id: number
  username: string
  email: string | null
}

export async function login(username: string, password: string): Promise<string> {
  const formData = new URLSearchParams()
  formData.append('username', username)
  formData.append('password', password)
  
  const response = await api.post<LoginResponse>('/api/login', formData)
  return response.data.access_token
}

export async function getCurrentUser(): Promise<User> {
  const response = await api.get<User>('/api/me')
  return response.data
}

// 项目相关接口
export interface Project {
  id: number
  name: string
  description: string | null
  owner_id: number
  created_at: string
}

export async function getProjects(): Promise<Project[]> {
  const response = await api.get<Project[]>('/api/projects')
  return response.data
}

export async function createProject(name: string, description?: string): Promise<Project> {
  const response = await api.post<Project>('/api/projects', { name, description })
  return response.data
}

// 需求文档相关接口
export interface RequirementDocument {
  id: number
  project_id: number
  title: string
  original_filename: string | null
  content: string | null
  parsed_content: string | null
  created_by: number
  created_at: string
  updated_at: string
}

export interface DocumentHistory {
  id: number
  document_id: number
  action: string
  old_content: string | null
  new_content: string | null
  changed_by: number
  created_at: string
}

export interface AISuggestion {
  id: number
  document_id: number
  suggestion: string
  section: string | null
  created_at: string
}

export async function getDocuments(projectId?: number): Promise<RequirementDocument[]> {
  const params = projectId ? { project_id: projectId } : {}
  const response = await api.get<RequirementDocument[]>('/api/documents', { params })
  return response.data
}

export async function getDocument(documentId: number): Promise<RequirementDocument> {
  const response = await api.get<RequirementDocument>(`/api/documents/${documentId}`)
  return response.data
}

export async function uploadDocument(file: File, projectId: number): Promise<{ id: number; message: string }> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('project_id', projectId.toString())
  const response = await api.post('/api/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return response.data
}

export async function getDocumentHistory(documentId: number): Promise<DocumentHistory[]> {
  const response = await api.get<DocumentHistory[]>(`/api/documents/${documentId}/history`)
  return response.data
}

export async function generateSuggestions(documentId: number): Promise<AISuggestion[]> {
  const response = await api.post<AISuggestion[]>(`/api/documents/${documentId}/suggestions`)
  return response.data
}

export async function getDocumentSuggestions(documentId: number): Promise<AISuggestion[]> {
  const response = await api.get<AISuggestion[]>(`/api/documents/${documentId}/suggestions`)
  return response.data
}