/**
 * Zustand store for document management
 * Handles document state, optimistic updates, and integration with main API
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  Document,
  DocumentCreateRequest,
  DocumentUpdateRequest,
  SearchQuery,
  SearchResponse,
  RequestState,
  PaginatedResponse,
} from '../types';
import { getMainApiClient, getWebSocketClient } from '../clients';

interface DocumentStore {
  // State
  documents: Record<string, Document>;
  selectedDocument: Document | null;
  searchResults: SearchResponse | null;
  requestStates: {
    loading: RequestState<Document[]>;
    creating: RequestState<Document>;
    updating: RequestState<Document>;
    deleting: RequestState<void>;
    searching: RequestState<SearchResponse>;
  };
  
  // Pagination
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
  
  // Filters
  filters: {
    type?: string;
    tags?: string[];
    search?: string;
    dateRange?: {
      from: string;
      to: string;
    };
  };
  
  // Actions
  loadDocuments: (params?: {
    page?: number;
    limit?: number;
    type?: string;
    tags?: string[];
    search?: string;
  }) => Promise<void>;
  loadDocument: (id: string) => Promise<void>;
  createDocument: (data: DocumentCreateRequest) => Promise<Document>;
  updateDocument: (data: DocumentUpdateRequest) => Promise<Document>;
  deleteDocument: (id: string) => Promise<void>;
  duplicateDocument: (id: string, title?: string) => Promise<Document>;
  searchDocuments: (query: SearchQuery) => Promise<SearchResponse>;
  selectDocument: (document: Document | null) => void;
  
  // Optimistic updates
  optimisticCreate: (data: DocumentCreateRequest) => string;
  optimisticUpdate: (data: DocumentUpdateRequest) => void;
  optimisticDelete: (id: string) => void;
  revertOptimistic: (tempId: string) => void;
  
  // Filters and pagination
  setFilters: (filters: Partial<DocumentStore['filters']>) => void;
  setPagination: (pagination: Partial<DocumentStore['pagination']>) => void;
  clearFilters: () => void;
  
  // Utility
  getDocument: (id: string) => Document | undefined;
  getDocumentsByType: (type: string) => Document[];
  getDocumentsByTags: (tags: string[]) => Document[];
  clearSearchResults: () => void;
  reset: () => void;
}

const initialState = {
  documents: {},
  selectedDocument: null,
  searchResults: null,
  requestStates: {
    loading: { status: 'idle', data: null, error: null, lastUpdated: null },
    creating: { status: 'idle', data: null, error: null, lastUpdated: null },
    updating: { status: 'idle', data: null, error: null, lastUpdated: null },
    deleting: { status: 'idle', data: null, error: null, lastUpdated: null },
    searching: { status: 'idle', data: null, error: null, lastUpdated: null },
  },
  pagination: {
    page: 1,
    limit: 20,
    total: 0,
    hasMore: false,
  },
  filters: {},
};

export const useDocumentStore = create<DocumentStore>()(
  devtools(
    immer(
      subscribeWithSelector((set, get) => ({
        ...initialState,

        // Load documents with pagination and filters
        loadDocuments: async (params) => {
          const client = getMainApiClient();
          
          set((state) => {
            state.requestStates.loading.status = 'loading';
            state.requestStates.loading.error = null;
          });

          try {
            const response = await client.getDocuments({
              page: params?.page || get().pagination.page,
              limit: params?.limit || get().pagination.limit,
              type: params?.type || get().filters.type,
              tags: params?.tags || get().filters.tags,
              search: params?.search || get().filters.search,
            });

            set((state) => {
              // Update documents
              response.data!.forEach(doc => {
                state.documents[doc.id] = doc;
              });

              // Update pagination
              state.pagination = {
                page: response.pagination.page,
                limit: response.pagination.limit,
                total: response.pagination.total,
                hasMore: response.pagination.has_more,
              };

              // Update request state
              state.requestStates.loading = {
                status: 'success',
                data: response.data!,
                error: null,
                lastUpdated: new Date().toISOString(),
              };
            });
          } catch (error) {
            set((state) => {
              state.requestStates.loading = {
                status: 'error',
                data: null,
                error: error instanceof Error ? error.message : 'Unknown error',
                lastUpdated: new Date().toISOString(),
              };
            });
            throw error;
          }
        },

        // Load single document
        loadDocument: async (id) => {
          const client = getMainApiClient();
          
          try {
            const document = await client.getDocument(id);
            set((state) => {
              state.documents[id] = document;
            });
          } catch (error) {
            console.error(`Failed to load document ${id}:`, error);
            throw error;
          }
        },

        // Create document with optimistic update
        createDocument: async (data) => {
          const client = getMainApiClient();
          const tempId = get().optimisticCreate(data);
          
          set((state) => {
            state.requestStates.creating.status = 'loading';
            state.requestStates.creating.error = null;
          });

          try {
            const document = await client.createDocument(data);
            
            set((state) => {
              // Remove temp document and add real one
              delete state.documents[tempId];
              state.documents[document.id] = document;
              
              state.requestStates.creating = {
                status: 'success',
                data: document,
                error: null,
                lastUpdated: new Date().toISOString(),
              };
            });

            return document;
          } catch (error) {
            // Revert optimistic update
            get().revertOptimistic(tempId);
            
            set((state) => {
              state.requestStates.creating = {
                status: 'error',
                data: null,
                error: error instanceof Error ? error.message : 'Unknown error',
                lastUpdated: new Date().toISOString(),
              };
            });
            throw error;
          }
        },

        // Update document with optimistic update
        updateDocument: async (data) => {
          const client = getMainApiClient();
          const originalDocument = get().documents[data.id];
          
          if (!originalDocument) {
            throw new Error(`Document ${data.id} not found`);
          }

          // Apply optimistic update
          get().optimisticUpdate(data);
          
          set((state) => {
            state.requestStates.updating.status = 'loading';
            state.requestStates.updating.error = null;
          });

          try {
            const document = await client.updateDocument(data);
            
            set((state) => {
              state.documents[document.id] = document;
              state.requestStates.updating = {
                status: 'success',
                data: document,
                error: null,
                lastUpdated: new Date().toISOString(),
              };
            });

            return document;
          } catch (error) {
            // Revert optimistic update
            set((state) => {
              state.documents[data.id] = originalDocument;
              state.requestStates.updating = {
                status: 'error',
                data: null,
                error: error instanceof Error ? error.message : 'Unknown error',
                lastUpdated: new Date().toISOString(),
              };
            });
            throw error;
          }
        },

        // Delete document with optimistic update
        deleteDocument: async (id) => {
          const client = getMainApiClient();
          const originalDocument = get().documents[id];
          
          if (!originalDocument) {
            throw new Error(`Document ${id} not found`);
          }

          // Apply optimistic delete
          get().optimisticDelete(id);
          
          set((state) => {
            state.requestStates.deleting.status = 'loading';
            state.requestStates.deleting.error = null;
          });

          try {
            await client.deleteDocument(id);
            
            set((state) => {
              state.requestStates.deleting = {
                status: 'success',
                data: undefined,
                error: null,
                lastUpdated: new Date().toISOString(),
              };
            });
          } catch (error) {
            // Revert optimistic delete
            set((state) => {
              state.documents[id] = originalDocument;
              state.requestStates.deleting = {
                status: 'error',
                data: null,
                error: error instanceof Error ? error.message : 'Unknown error',
                lastUpdated: new Date().toISOString(),
              };
            });
            throw error;
          }
        },

        // Duplicate document
        duplicateDocument: async (id, title) => {
          const client = getMainApiClient();
          
          try {
            const document = await client.duplicateDocument(id, title);
            set((state) => {
              state.documents[document.id] = document;
            });
            return document;
          } catch (error) {
            console.error(`Failed to duplicate document ${id}:`, error);
            throw error;
          }
        },

        // Search documents
        searchDocuments: async (query) => {
          const client = getMainApiClient();
          
          set((state) => {
            state.requestStates.searching.status = 'loading';
            state.requestStates.searching.error = null;
          });

          try {
            const response = await client.search(query);
            
            set((state) => {
              state.searchResults = response;
              state.requestStates.searching = {
                status: 'success',
                data: response,
                error: null,
                lastUpdated: new Date().toISOString(),
              };
            });

            return response;
          } catch (error) {
            set((state) => {
              state.requestStates.searching = {
                status: 'error',
                data: null,
                error: error instanceof Error ? error.message : 'Unknown error',
                lastUpdated: new Date().toISOString(),
              };
            });
            throw error;
          }
        },

        // Select document
        selectDocument: (document) => {
          set((state) => {
            state.selectedDocument = document;
          });
        },

        // Optimistic create
        optimisticCreate: (data) => {
          const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          const now = new Date().toISOString();
          
          const tempDocument: Document = {
            id: tempId,
            title: data.title,
            content: data.content,
            type: data.type,
            tags: data.tags || [],
            created_at: now,
            updated_at: now,
            author: data.author,
            source_url: data.source_url,
            metadata: data.metadata || {},
          };

          set((state) => {
            state.documents[tempId] = tempDocument;
          });

          return tempId;
        },

        // Optimistic update
        optimisticUpdate: (data) => {
          set((state) => {
            const existing = state.documents[data.id];
            if (existing) {
              state.documents[data.id] = {
                ...existing,
                ...data,
                updated_at: new Date().toISOString(),
              };
            }
          });
        },

        // Optimistic delete
        optimisticDelete: (id) => {
          set((state) => {
            delete state.documents[id];
            if (state.selectedDocument?.id === id) {
              state.selectedDocument = null;
            }
          });
        },

        // Revert optimistic
        revertOptimistic: (tempId) => {
          set((state) => {
            delete state.documents[tempId];
          });
        },

        // Set filters
        setFilters: (filters) => {
          set((state) => {
            state.filters = { ...state.filters, ...filters };
          });
        },

        // Set pagination
        setPagination: (pagination) => {
          set((state) => {
            state.pagination = { ...state.pagination, ...pagination };
          });
        },

        // Clear filters
        clearFilters: () => {
          set((state) => {
            state.filters = {};
          });
        },

        // Get document
        getDocument: (id) => {
          return get().documents[id];
        },

        // Get documents by type
        getDocumentsByType: (type) => {
          return Object.values(get().documents).filter(doc => doc.type === type);
        },

        // Get documents by tags
        getDocumentsByTags: (tags) => {
          return Object.values(get().documents).filter(doc =>
            tags.some(tag => doc.tags.includes(tag))
          );
        },

        // Clear search results
        clearSearchResults: () => {
          set((state) => {
            state.searchResults = null;
          });
        },

        // Reset store
        reset: () => {
          set(initialState);
        },
      }))
    ),
    { name: 'document-store' }
  )
);

// WebSocket integration
const webSocket = getWebSocketClient();

// Subscribe to document changes
webSocket.on('document_change', (event) => {
  const store = useDocumentStore.getState();
  
  switch (event.action) {
    case 'created':
      if (event.document_id) {
        // Reload the document if we're interested
        store.loadDocument(event.document_id).catch(console.error);
      }
      break;
    
    case 'updated':
      if (event.document_id && event.changes) {
        useDocumentStore.setState((state) => {
          const existing = state.documents[event.document_id];
          if (existing) {
            state.documents[event.document_id] = {
              ...existing,
              ...event.changes,
              updated_at: new Date().toISOString(),
            };
          }
        });
      }
      break;
    
    case 'deleted':
      if (event.document_id) {
        useDocumentStore.setState((state) => {
          delete state.documents[event.document_id];
          if (state.selectedDocument?.id === event.document_id) {
            state.selectedDocument = null;
          }
        });
      }
      break;
  }
});

// Persist selected document ID to localStorage
useDocumentStore.subscribe(
  (state) => state.selectedDocument?.id,
  (selectedId) => {
    if (selectedId) {
      localStorage.setItem('synapse-selected-document', selectedId);
    } else {
      localStorage.removeItem('synapse-selected-document');
    }
  }
);

// Restore selected document on load
const savedSelectedId = localStorage.getItem('synapse-selected-document');
if (savedSelectedId) {
  // Restore selected document when it's loaded
  useDocumentStore.subscribe(
    (state) => state.documents[savedSelectedId],
    (document) => {
      if (document && !useDocumentStore.getState().selectedDocument) {
        useDocumentStore.getState().selectDocument(document);
      }
    }
  );
}