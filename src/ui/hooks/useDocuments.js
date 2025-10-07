/**
 * useDocuments.js - Hook for document management operations
 * Handles CRUD operations and document state management
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { mainApiClient } from '../clients/main-api';

export const useDocuments = ({
  search = '',
  types = [],
  tags = [],
  sortBy = 'updated_at',
  sortDirection = 'desc',
  page = 1,
  limit = 20,
  autoRefresh = false,
  refreshInterval = 30000
} = {}) => {
  const [documents, setDocuments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  
  const abortControllerRef = useRef(null);
  const refreshTimeoutRef = useRef(null);
  
  // Fetch documents
  const fetchDocuments = useCallback(async (params = {}) => {
    try {
      setLoading(true);
      setError(null);
      
      // Cancel any existing request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      abortControllerRef.current = new AbortController();
      
      const requestParams = {
        page,
        limit,
        search: search || undefined,
        types: types.length > 0 ? types : undefined,
        tags: tags.length > 0 ? tags : undefined,
        sort_by: sortBy,
        sort_direction: sortDirection,
        ...params
      };
      
      const response = await mainApiClient.getDocuments(requestParams);
      
      setDocuments(response.data || []);
      setTotalCount(response.pagination?.total || 0);
      setLastUpdated(new Date());
      
      return response;
      
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to fetch documents:', err);
        setError(err.message || 'Failed to load documents');
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, types, tags, sortBy, sortDirection, page, limit]);
  
  // Initial fetch and parameter change handling
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchDocuments();
    }, 100); // Debounce parameter changes
    
    return () => clearTimeout(timeoutId);
  }, [fetchDocuments]);
  
  // Auto-refresh setup
  useEffect(() => {
    if (!autoRefresh || !refreshInterval) return;
    
    const scheduleRefresh = () => {
      refreshTimeoutRef.current = setTimeout(() => {
        fetchDocuments().then(() => {
          scheduleRefresh();
        });
      }, refreshInterval);
    };
    
    scheduleRefresh();
    
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [autoRefresh, refreshInterval, fetchDocuments]);
  
  // Manual refetch
  const refetch = useCallback(() => {
    return fetchDocuments();
  }, [fetchDocuments]);
  
  // Create document
  const createDocument = useCallback(async (documentData) => {
    try {
      setLoading(true);
      const response = await mainApiClient.createDocument(documentData);
      
      // Add to local state
      setDocuments(prev => [response, ...prev]);
      setTotalCount(prev => prev + 1);
      
      return response;
    } catch (err) {
      console.error('Failed to create document:', err);
      setError(err.message || 'Failed to create document');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Update document
  const updateDocument = useCallback(async (documentData) => {
    try {
      setLoading(true);
      const response = await mainApiClient.updateDocument(documentData);
      
      // Update in local state
      setDocuments(prev => 
        prev.map(doc => doc.id === response.id ? response : doc)
      );
      
      return response;
    } catch (err) {
      console.error('Failed to update document:', err);
      setError(err.message || 'Failed to update document');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Delete document
  const deleteDocument = useCallback(async (documentId) => {
    try {
      setLoading(true);
      await mainApiClient.deleteDocument(documentId);
      
      // Remove from local state
      setDocuments(prev => prev.filter(doc => doc.id !== documentId));
      setTotalCount(prev => prev - 1);
      
      return true;
    } catch (err) {
      console.error('Failed to delete document:', err);
      setError(err.message || 'Failed to delete document');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Duplicate document
  const duplicateDocument = useCallback(async (documentId, title = null) => {
    try {
      setLoading(true);
      const response = await mainApiClient.duplicateDocument(documentId, title);
      
      // Add to local state
      setDocuments(prev => [response, ...prev]);
      setTotalCount(prev => prev + 1);
      
      return response;
    } catch (err) {
      console.error('Failed to duplicate document:', err);
      setError(err.message || 'Failed to duplicate document');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Batch delete documents
  const batchDeleteDocuments = useCallback(async (documentIds) => {
    try {
      setLoading(true);
      await mainApiClient.batchDeleteDocuments(documentIds);
      
      // Remove from local state
      setDocuments(prev => 
        prev.filter(doc => !documentIds.includes(doc.id))
      );
      setTotalCount(prev => prev - documentIds.length);
      
      return true;
    } catch (err) {
      console.error('Failed to batch delete documents:', err);
      setError(err.message || 'Failed to delete documents');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Get document by ID
  const getDocument = useCallback(async (documentId) => {
    try {
      const response = await mainApiClient.getDocument(documentId);
      return response;
    } catch (err) {
      console.error('Failed to get document:', err);
      setError(err.message || 'Failed to get document');
      throw err;
    }
  }, []);
  
  // Search documents
  const searchDocuments = useCallback(async (query, options = {}) => {
    try {
      setLoading(true);
      const searchQuery = {
        query,
        filters: {
          type: types.length > 0 ? types : undefined,
          tags: tags.length > 0 ? tags : undefined
        },
        ...options
      };
      
      const response = await mainApiClient.search(searchQuery);
      return response;
    } catch (err) {
      console.error('Failed to search documents:', err);
      setError(err.message || 'Failed to search documents');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [types, tags]);
  
  // Get similar documents
  const getSimilarDocuments = useCallback(async (documentId, limit = 10) => {
    try {
      const response = await mainApiClient.getSimilarDocuments(documentId, limit);
      return response;
    } catch (err) {
      console.error('Failed to get similar documents:', err);
      setError(err.message || 'Failed to get similar documents');
      throw err;
    }
  }, []);
  
  // Get document versions
  const getDocumentVersions = useCallback(async (documentId) => {
    try {
      const response = await mainApiClient.getDocumentVersions(documentId);
      return response;
    } catch (err) {
      console.error('Failed to get document versions:', err);
      setError(err.message || 'Failed to get document versions');
      throw err;
    }
  }, []);
  
  // Cleanup
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, []);
  
  // Calculate pagination info
  const pagination = React.useMemo(() => {
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;
    const startIndex = (page - 1) * limit + 1;
    const endIndex = Math.min(page * limit, totalCount);
    
    return {
      page,
      limit,
      totalCount,
      totalPages,
      hasNextPage,
      hasPrevPage,
      startIndex,
      endIndex
    };
  }, [page, limit, totalCount]);
  
  return {
    // Data
    documents,
    totalCount,
    pagination,
    lastUpdated,
    
    // State
    loading,
    error,
    
    // CRUD operations
    createDocument,
    updateDocument,
    deleteDocument,
    duplicateDocument,
    batchDeleteDocuments,
    getDocument,
    
    // Search operations
    searchDocuments,
    getSimilarDocuments,
    getDocumentVersions,
    
    // Actions
    refetch,
    
    // Utils
    isEmpty: documents.length === 0,
    hasData: documents.length > 0
  };
};

export default useDocuments;