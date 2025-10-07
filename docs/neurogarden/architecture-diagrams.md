# NeuroGarden Architecture Diagrams

Visual representations of the Neural UI Integration Architecture.

## 1. System Architecture Overview

```mermaid
graph TB
    subgraph "Frontend Layer - NeuroGarden UI"
        A[App.vue] --> B[Router]
        B --> C[HomeView]
        B --> D[LibraryView]
        B --> E[ReaderView]
        B --> F[SearchView]
        B --> G[KnowledgeGraphView]
        B --> H[PathwaysView]
    end

    subgraph "State Management - Pinia Stores"
        I[Neural Context Store]
        J[Document Context Store]
        K[User Preferences Store]
        L[Navigation Store]
        M[Pathway Store]
        N[Knowledge Graph Store]
        O[Search Store]
    end

    subgraph "Service Layer"
        P[Cortex API Client]
        Q[WebSocket Manager]
        R[Cache Manager]
    end

    subgraph "Backend Services"
        S[Cortex API :8000]
        T[Neo4j :7687]
        U[PostgreSQL :5432]
        V[Qdrant :6333]
        W[Redis :6379]
    end

    E --> I
    E --> J
    F --> O
    G --> N
    H --> M

    I --> P
    J --> P
    O --> P
    M --> P
    N --> P

    P --> S
    Q --> S
    R --> W

    S --> T
    S --> U
    S --> V
    S --> W

    style A fill:#e1f5ff
    style B fill:#fff3e0
    style I fill:#f3e5f5
    style J fill:#f3e5f5
    style K fill:#f3e5f5
    style L fill:#f3e5f5
    style M fill:#f3e5f5
    style N fill:#f3e5f5
    style O fill:#f3e5f5
    style P fill:#e8f5e9
    style Q fill:#e8f5e9
    style R fill:#e8f5e9
    style S fill:#fce4ec
    style T fill:#fff9c4
    style U fill:#fff9c4
    style V fill:#fff9c4
    style W fill:#fff9c4
```

## 2. Navigation Flow Diagram

```mermaid
stateDiagram-v2
    [*] --> Home
    Home --> Library: Browse
    Home --> Search: Quick Search

    Library --> Upload: Upload Document
    Library --> Reader: Select Document
    Upload --> Library: Upload Complete

    Reader --> Pathways: View Pathways
    Reader --> KnowledgeGraph: Explore Graph
    Reader --> Search: Search in Document

    Search --> Reader: Select Result
    Search --> KnowledgeGraph: View Related

    KnowledgeGraph --> Reader: View Document
    KnowledgeGraph --> Search: Find Related

    Pathways --> KnowledgeGraph: Expand
    Pathways --> Reader: Return

    Reader --> Library: Back
    Search --> Home: Back
    KnowledgeGraph --> Home: Back

    state Reader {
        [*] --> Content
        Content --> Sidebar
        Sidebar --> PathwayPanel
        Sidebar --> MetadataPanel
        Sidebar --> AnnotationsPanel
        Sidebar --> ChatPanel
    }

    state KnowledgeGraph {
        [*] --> GraphView
        GraphView --> NodeDetails
        NodeDetails --> ExpandNode
        ExpandNode --> GraphView
    }
```

## 3. Data Flow Architecture

```mermaid
sequenceDiagram
    participant U as User
    participant V as Vue Component
    participant S as Pinia Store
    participant C as API Client
    participant R as Redis Cache
    participant A as Cortex API
    participant D as Database

    U->>V: Interaction
    V->>S: Action (e.g., loadPathways)

    alt Data in Store Cache
        S-->>V: Return Cached Data
    else No Cache
        S->>C: API Request

        alt Data in Redis
            C->>R: Check Cache
            R-->>C: Return Cached Data
            C-->>S: Return Data
        else No Redis Cache
            C->>A: HTTP/REST Request
            A->>D: Query Database
            D-->>A: Result
            A-->>C: Response
            C->>R: Update Cache (TTL: 5min)
            C-->>S: Return Data
        end

        S->>S: Update Store State
        S-->>V: Return Fresh Data
    end

    V->>V: Render UI
    V-->>U: Display Result

    Note over A,D: WebSocket for Real-time Updates
    A->>C: WebSocket Message
    C->>S: Handle Update
    S->>S: Update State
    S-->>V: Reactive Update
    V-->>U: UI Updates
```

## 4. Component Communication Pattern

```mermaid
graph LR
    subgraph "Reader View"
        A[ReaderView.vue] --> B[ReaderContent]
        A --> C[ReaderSidebar]
        C --> D[PathwayConnections]
        C --> E[KnowledgeGraphMini]
        C --> F[AnnotationsList]
    end

    subgraph "Shared State - Pinia"
        G[Document Store]
        H[Pathway Store]
        I[Neural Store]
    end

    subgraph "Events Bus"
        J[Event Emitter]
    end

    A -.->|read/write| G
    A -.->|read/write| H
    D -.->|read/write| H
    D -.->|read/write| I
    E -.->|read/write| I

    D -->|emit| J
    E -->|listen| J
    A -->|listen| J

    style A fill:#e3f2fd
    style D fill:#f3e5f5
    style E fill:#f3e5f5
    style G fill:#fff3e0
    style H fill:#fff3e0
    style I fill:#fff3e0
    style J fill:#e8f5e9
```

## 5. State Management Hierarchy

```mermaid
graph TD
    A[Root Store] --> B[App Config]
    A --> C[User State]

    B --> D[Theme]
    B --> E[Feature Flags]

    C --> F[Authentication]
    C --> G[Preferences]

    A --> H[Domain Stores]

    H --> I[Neural Context Store]
    H --> J[Document Context Store]
    H --> K[Navigation Store]

    I --> L[Pathways Map]
    I --> M[Concepts Map]
    I --> N[Graph Cache]

    J --> O[Current Document]
    J --> P[Reading Position]
    J --> Q[Annotations]

    K --> R[Route Stack]
    K --> S[Feature Context]
    K --> T[Breadcrumbs]

    style A fill:#1976d2,color:#fff
    style H fill:#7b1fa2,color:#fff
    style I fill:#c2185b,color:#fff
    style J fill:#c2185b,color:#fff
    style K fill:#c2185b,color:#fff
```

## 6. Caching Strategy Layers

```mermaid
graph TB
    A[Component Request] --> B{Check Component Cache}

    B -->|Hit| C[Return Immediate]
    B -->|Miss| D{Check Store Cache}

    D -->|Hit| E[Update Component Cache]
    D -->|Miss| F{Check Redis Cache}

    E --> C

    F -->|Hit| G[Update Store Cache]
    F -->|Miss| H[API Request]

    G --> E

    H --> I[Database Query]
    I --> J[Update Redis Cache]
    J --> G

    subgraph "Layer 1: Component (30s TTL)"
        B
        C
    end

    subgraph "Layer 2: Store (5min TTL)"
        D
        E
    end

    subgraph "Layer 3: Redis (1hr TTL)"
        F
        G
    end

    subgraph "Layer 4: Database"
        H
        I
        J
    end

    style B fill:#e3f2fd
    style D fill:#f3e5f5
    style F fill:#fff3e0
    style I fill:#ffebee
```

## 7. WebSocket Real-time Update Flow

```mermaid
sequenceDiagram
    participant D as Database
    participant A as Cortex API
    participant W as WebSocket Server
    participant C as WS Client
    participant S as Pinia Store
    participant V as Vue Component

    D->>A: Data Change Event
    A->>W: Publish Update
    W->>C: WebSocket Message

    Note over C: Message Type Detection

    alt Pathway Update
        C->>S: handlePathwayUpdate()
        S->>S: Update Pathway in Store
        S-->>V: Reactive Update
    else Concept Update
        C->>S: handleConceptUpdate()
        S->>S: Update Concept in Store
        S-->>V: Reactive Update
    else Graph Update
        C->>S: handleGraphUpdate()
        S->>S: Invalidate Graph Cache
        S->>A: Fetch Fresh Graph Data
        A-->>S: Updated Graph
        S-->>V: Reactive Update
    end

    V->>V: Re-render
    Note over V: User sees live updates
```

## 8. Reader-to-Knowledge Graph Integration

```mermaid
sequenceDiagram
    participant U as User
    participant R as ReaderView
    participant P as PathwayStore
    participant G as GraphStore
    participant API as Cortex API
    participant KG as KnowledgeGraphView

    U->>R: Select Text with Concepts
    R->>R: Extract Concept IDs
    R->>P: highlightConceptsInText(ids)
    P->>P: Update selectedConcepts

    Note over R,P: Sidebar Updates Automatically

    U->>R: Click "View in Graph"
    R->>P: Get selectedConcepts
    P-->>R: Return Concept IDs

    R->>Router: push('/knowledge-graph')
    Router->>KG: Mount Component

    KG->>G: Check for focusNodeId in state
    G-->>KG: Return Concept ID from Reader

    KG->>API: loadGraphForNode(conceptId)
    API-->>KG: Graph Data

    KG->>G: setGraphData() + selectNode()
    G->>G: Update State

    KG->>KG: Render Graph with Node Highlighted

    U->>KG: View Node
    Note over KG: Concept from Reader is in focus
```

## 9. Cross-Feature Search Integration

```mermaid
graph TB
    subgraph "Search Entry Points"
        A[Global Search Bar]
        B[Reader In-Document Search]
        C[Knowledge Graph Query]
    end

    A --> D[Search Store]
    B --> D
    C --> D

    D --> E[Search API]

    E --> F{Search Type}

    F -->|Full-Text| G[PostgreSQL Full-Text]
    F -->|Semantic| H[Qdrant Vector Search]
    F -->|Graph| I[Neo4j Cypher Query]

    G --> J[Merge Results]
    H --> J
    I --> J

    J --> K[Search Store State]

    K --> L{Result Context}

    L -->|Document Result| M[Navigate to Reader]
    L -->|Concept Result| N[Navigate to Graph]
    L -->|Pathway Result| O[Show in Pathways]

    style D fill:#e3f2fd
    style K fill:#f3e5f5
    style E fill:#fff3e0
```

## 10. Performance Optimization Strategy

```mermaid
graph TD
    A[UI Request] --> B{Data Size Check}

    B -->|< 100 items| C[Direct Rendering]
    B -->|100-1000 items| D[Virtual Scrolling]
    B -->|> 1000 items| E[Pagination + Virtual Scroll]

    C --> F[Render Complete]
    D --> F
    E --> F

    F --> G{Visualization Type}

    G -->|Graph| H{Node Count}

    H -->|< 200 nodes| I[SVG Rendering]
    H -->|> 200 nodes| J[Canvas Rendering]

    I --> K[Interactive Elements]
    J --> K

    K --> L{User Interaction}

    L -->|Pan/Zoom| M[Debounced Updates]
    L -->|Search| N[Throttled Queries]
    L -->|Selection| O[Immediate Feedback]

    M --> P[Optimized Render]
    N --> P
    O --> P

    style B fill:#e3f2fd
    style G fill:#f3e5f5
    style H fill:#fff3e0
    style L fill:#e8f5e9
```

## 11. Module Dependency Graph

```mermaid
graph LR
    A[Views] --> B[Components]
    A --> C[Stores]
    A --> D[Composables]

    B --> C
    B --> D
    B --> E[Services]

    C --> E

    D --> E
    D --> C

    E --> F[API Clients]
    E --> G[Utilities]

    F --> H[Cortex API]

    style A fill:#e3f2fd
    style B fill:#f3e5f5
    style C fill:#fff3e0
    style D fill:#e8f5e9
    style E fill:#fce4ec
    style F fill:#f0f4c3
```

## 12. Feature Integration Matrix

```mermaid
graph TD
    subgraph "Reader Features"
        A[Content Display]
        B[Pathway Sidebar]
        C[Annotations]
        D[TOC Navigation]
    end

    subgraph "Search Features"
        E[Full-Text Search]
        F[Semantic Search]
        G[Filter Results]
    end

    subgraph "Graph Features"
        H[Graph Visualization]
        I[Node Exploration]
        J[Query Builder]
    end

    subgraph "Shared State"
        K[Neural Context]
        L[Document Context]
        M[Search Context]
    end

    A -.->|uses| L
    B -.->|uses| K
    C -.->|uses| L

    E -.->|updates| M
    F -.->|uses| K
    G -.->|updates| M

    H -.->|uses| K
    I -.->|updates| K
    J -.->|uses| M

    B -->|navigates to| H
    E -->|navigates to| A
    I -->|navigates to| A

    style K fill:#e3f2fd
    style L fill:#f3e5f5
    style M fill:#fff3e0
```

---

## Legend

### Colors

- **Blue** (#e3f2fd): UI Layer / Views
- **Purple** (#f3e5f5): State Management / Stores
- **Orange** (#fff3e0): Service Layer / APIs
- **Green** (#e8f5e9): Composables / Utilities
- **Pink** (#fce4ec): Backend Services
- **Yellow** (#fff9c4): Databases

### Relationships

- **Solid Line** (→): Direct dependency or data flow
- **Dotted Line** (-.->): Reactive relationship or event
- **Dashed Line** (-->>): Return value or response

---

## Using These Diagrams

1. **System Overview**: Start here to understand the overall architecture
2. **Navigation Flow**: Understand user journey through the app
3. **Data Flow**: Learn how data moves through layers
4. **Component Communication**: See how components interact
5. **Performance**: Understand optimization strategies

These diagrams are rendered using Mermaid.js and can be viewed in:
- GitHub/GitLab markdown viewers
- VS Code with Mermaid extension
- Online Mermaid editors (mermaid.live)
