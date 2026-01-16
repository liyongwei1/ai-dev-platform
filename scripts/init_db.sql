-- 用户表
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(100),
    created_at TIMESTAMP DEFAULT now(),
    updated_at TIMESTAMP DEFAULT now()
);

-- 插入初始用户数据（用户名: admin, 密码: admin123）
-- 密码使用 bcrypt 加密
INSERT INTO users (username, password_hash, email) VALUES 
('admin', '$2b$12$p8OYzj6RU8/Wa51MCU8YXu95j3qrH0k7bk967/KXa5lg5ycLQ0pVC', 'admin@example.com');
