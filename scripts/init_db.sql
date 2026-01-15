CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE requirements (
    id SERIAL PRIMARY KEY,
    project_id INT,
    content JSONB,
    version INT,
    created_at TIMESTAMP DEFAULT now()
);
