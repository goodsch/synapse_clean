# Project Overview

This document provides a consolidated overview of the Synapse project, including its scope, architecture, features, and status.

## 🎯 Project Scope

**Vision**: To create a biologically-inspired neural text processing system that strengthens and decays information pathways, mimicking human memory.

**Core Innovation**: The integration of a 15-stage "second-brain" M2 pipeline with four distinct types of neural decay mechanisms.

## 🏗️ Architecture

### Key Modules

*   **Cortex**: A 6-layer ingestion and processing engine.
*   **NeuroGarden**: A user interface for reading and exploring the processed information, with AI assistant integration.

### Data Storage

*   **PostgreSQL**: For structured data, metadata, and document storage.
*   **Neo4j**: To maintain the knowledge graph, featuring 11 relationship types.
*   **Qdrant**: For vector embeddings to enable semantic search.
*   **Redis**: Used for caching and managing session state.

## ✅ Features

### Core System

*   A neural processing engine with a 6-layer architecture.
*   Integration with the 15-stage M2 pipeline.
*   A pathway manager that implements four types of decay.
*   A knowledge graph with 11 distinct relationship types.
*   A multi-database architecture with connection pooling.
*   A Neural API server built with FastAPI.
*   A main server built with Node.js and Express.

### Integrations

*   **Calibre**: For ebook library integration.
*   **Karakeep**: For bookmark integration.

## 📊 Project Status

The project is currently in the deployment phase. The core system and integration infrastructure are complete. The UI components have been built but are pending full integration. The testing suite is at 80% completion, and the documentation is 90% complete.

## 🚀 Next Steps

The immediate focus is on integrating the UI with the backend APIs, setting up the build system for the frontend, and implementing WebSocket handlers for real-time updates.
