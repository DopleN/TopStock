-- Enable pgvector for RAG embeddings (Phase 3).
-- Runs automatically the first time the db container initializes its volume.
CREATE EXTENSION IF NOT EXISTS vector;
