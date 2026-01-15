# AI Dev Platform（LLM 驱动的智能研发中枢）

这是一个面向 **IDE 智能研发助手** 的大模型驱动研发平台，核心目标是让 LLM 具备：

> 读懂需求 → 生成设计 → 对齐代码 → 反向修正设计 → 连接真实数据库与日志 → 辅助研发决策

本系统通过 MCP（Model Context Protocol）向 IDE 提供工程级能力，而不仅是聊天。

---

## 核心能力

### 1. 文档智能化
- 结构化需求文档管理
- 详细设计自动生成与版本追踪
- 基于代码的详细设计反向修正

### 2. MCP 接口（供 IDE / Copilot / Cursor 使用）

支持以下 MCP 方法：

| 方法 | 说明 |
|------|------|
| `get_requirements` | 获取当前项目需求 |
| `get_design` | 获取详细设计 |
| `sync_design_from_code` | 根据代码自动更新设计 |
| `get_logs` | 获取测试环境日志 |
| `exec_sql` | 在测试环境执行 SQL |
| `get_ddl` | 获取表结构 |
| `query_table` | 查询数据库 |

---

## 技术架构

| 层 | 技术 |
|----|------|
| 前端 | React + TypeScript |
| API | FastAPI |
| MCP Server | JSON-RPC / WebSocket |
| LLM | 可对接 GPT / Claude / 本地模型 |
| 数据库 | PostgreSQL + MongoDB |
| 容器化 | Docker Compose |

---

## 为什么不是普通 RAG？

本项目不是“文档问答”，而是：

> **让大模型接入真实工程上下文（代码、设计、数据库、日志）**

让它成为真正的：
- 架构师
- 设计评审
- 测试分析师
- 代码审计助手

---

## 适用场景

- 大型系统需求/设计与代码不一致
- AI 自动补设计
- AI 辅助定位 Bug
- AI 直接查库 & 查日志
- AI 帮你 review PR

---

## 启动方式

```bash
cp .env.example .env
docker-compose up -d