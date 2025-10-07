/**
 * DocumentDashboard.jsx - Document management interface
 * Provides comprehensive document CRUD operations with search, filtering, and batch actions
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDocuments } from '../hooks/useDocuments';
import { useDebounce } from '../hooks/useDebounce';
import { formatDate, formatFileSize, truncateText } from '../utils/formatters';
import { downloadFile, copyToClipboard } from '../utils/file';

const DOCUMENT_TYPES = {
  note: { label: 'Note', color: '#10b981', icon: '📝' },
  article: { label: 'Article', color: '#3b82f6', icon: '📰' },
  research: { label: 'Research', color: '#8b5cf6', icon: '🔬' },
  reference: { label: 'Reference', color: '#f59e0b', icon: '📚' }
};

const VIEW_MODES = {
  grid: { label: 'Grid', icon: '▦' },
  list: { label: 'List', icon: '☰' },
  table: { label: 'Table', icon: '☷' }
};

const SORT_OPTIONS = [
  { value: 'updated_at', label: 'Last Modified', direction: 'desc' },
  { value: 'created_at', label: 'Created', direction: 'desc' },
  { value: 'title', label: 'Title', direction: 'asc' },
  { value: 'type', label: 'Type', direction: 'asc' }
];

export const DocumentDashboard = ({
  className = '',
  initialView = 'grid',
  pageSize = 20,
  showBatchActions = true,
  showFilters = true,
  onDocumentSelect = null,
  onDocumentOpen = null,
  enableAnalytics = true
}) => {
  // State management
  const [viewMode, setViewMode] = useState(initialView);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypes, setSelectedTypes] = useState(new Set());
  const [selectedTags, setSelectedTags] = useState(new Set());
  const [sortBy, setSortBy] = useState('updated_at');
  const [sortDirection, setSortDirection] = useState('desc');
  const [selectedDocuments, setSelectedDocuments] = useState(new Set());
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingDocument, setEditingDocument] = useState(null);
  const [page, setPage] = useState(1);
  
  // Debounced search
  const debouncedSearch = useDebounce(searchQuery, 300);
  
  // API hook
  const {
    documents,
    totalCount,
    loading,
    error,
    createDocument,
    updateDocument,
    deleteDocument,
    duplicateDocument,
    batchDeleteDocuments,
    refetch
  } = useDocuments({
    search: debouncedSearch,
    types: Array.from(selectedTypes),
    tags: Array.from(selectedTags),
    sortBy,
    sortDirection,
    page,
    limit: pageSize
  });
  
  // Get available tags from all documents
  const availableTags = useMemo(() => {
    const tagSet = new Set();
    documents.forEach(doc => {
      doc.tags.forEach(tag => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [documents]);
  
  // Handle document selection
  const handleDocumentSelect = useCallback((document, selected) => {
    const newSelected = new Set(selectedDocuments);
    if (selected) {
      newSelected.add(document.id);
    } else {
      newSelected.delete(document.id);
    }
    setSelectedDocuments(newSelected);
    onDocumentSelect?.(document, selected);
  }, [selectedDocuments, onDocumentSelect]);
  
  // Handle select all
  const handleSelectAll = useCallback((selected) => {
    if (selected) {
      setSelectedDocuments(new Set(documents.map(doc => doc.id)));
    } else {
      setSelectedDocuments(new Set());
    }
  }, [documents]);
  
  // Handle batch delete
  const handleBatchDelete = useCallback(async () => {
    if (!selectedDocuments.size) return;
    
    if (window.confirm(`Delete ${selectedDocuments.size} documents? This action cannot be undone.`)) {
      try {
        await batchDeleteDocuments(Array.from(selectedDocuments));
        setSelectedDocuments(new Set());
        refetch();
      } catch (error) {
        console.error('Batch delete failed:', error);
        alert('Failed to delete documents. Please try again.');
      }
    }
  }, [selectedDocuments, batchDeleteDocuments, refetch]);
  
  // Handle document creation
  const handleCreateDocument = useCallback(async (documentData) => {
    try {
      await createDocument(documentData);
      setShowCreateModal(false);
      refetch();
    } catch (error) {
      console.error('Document creation failed:', error);
      alert('Failed to create document. Please try again.');
    }
  }, [createDocument, refetch]);
  
  // Handle document update
  const handleUpdateDocument = useCallback(async (documentData) => {
    try {
      await updateDocument(documentData);
      setEditingDocument(null);
      refetch();
    } catch (error) {
      console.error('Document update failed:', error);
      alert('Failed to update document. Please try again.');
    }
  }, [updateDocument, refetch]);
  
  // Handle document duplicate
  const handleDuplicate = useCallback(async (documentId) => {
    try {
      await duplicateDocument(documentId);
      refetch();
    } catch (error) {
      console.error('Document duplication failed:', error);
      alert('Failed to duplicate document. Please try again.');
    }
  }, [duplicateDocument, refetch]);
  
  // Filter and sorting logic
  const filteredAndSortedDocuments = useMemo(() => {
    return documents; // API handles filtering and sorting
  }, [documents]);
  
  // Pagination calculations
  const totalPages = Math.ceil(totalCount / pageSize);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;
  
  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, selectedTypes, selectedTags, sortBy, sortDirection]);
  
  const renderDocumentCard = (document) => {
    const isSelected = selectedDocuments.has(document.id);
    const docType = DOCUMENT_TYPES[document.type] || DOCUMENT_TYPES.note;
    
    return (
      <div 
        key={document.id} 
        className={`document-card ${isSelected ? 'document-card--selected' : ''}`}
        onClick={() => onDocumentOpen?.(document)}
      >
        <div className="document-card__header">
          <div className="document-card__type" style={{ color: docType.color }}>
            <span className="document-card__icon">{docType.icon}</span>
            <span className="document-card__type-label">{docType.label}</span>
          </div>
          
          <div className="document-card__actions">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => {
                e.stopPropagation();
                handleDocumentSelect(document, e.target.checked);
              }}
              className="document-card__checkbox"
            />
            
            <div className="document-card__menu">
              <button 
                className="menu-trigger"
                onClick={(e) => {
                  e.stopPropagation();
                  // Toggle menu
                }}
              >
                ⋮
              </button>
              <div className="menu-dropdown">
                <button onClick={() => setEditingDocument(document)}>Edit</button>
                <button onClick={() => handleDuplicate(document.id)}>Duplicate</button>
                <button onClick={() => copyToClipboard(document.content)}>Copy Content</button>
                <button 
                  onClick={() => {
                    if (window.confirm('Delete this document?')) {
                      deleteDocument(document.id);
                    }
                  }}
                  className="menu-item--danger"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
        
        <div className="document-card__content">
          <h3 className="document-card__title">{document.title}</h3>
          <p className="document-card__excerpt">
            {truncateText(document.content, 120)}
          </p>
          
          {document.tags.length > 0 && (
            <div className="document-card__tags">
              {document.tags.slice(0, 3).map(tag => (
                <span key={tag} className="tag">{tag}</span>
              ))}
              {document.tags.length > 3 && (
                <span className="tag tag--more">+{document.tags.length - 3}</span>
              )}
            </div>
          )}
        </div>
        
        <div className="document-card__footer">
          <div className="document-card__meta">
            <span className="meta-item">
              <span className="meta-label">Modified:</span>
              <span className="meta-value">{formatDate(document.updated_at)}</span>
            </span>
            {document.author && (
              <span className="meta-item">
                <span className="meta-label">By:</span>
                <span className="meta-value">{document.author}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };
  
  const renderListView = () => {
    return (
      <div className="document-list">
        {filteredAndSortedDocuments.map(doc => (
          <div 
            key={doc.id} 
            className={`document-list-item ${selectedDocuments.has(doc.id) ? 'document-list-item--selected' : ''}`}
            onClick={() => onDocumentOpen?.(doc)}
          >
            <div className="list-item__checkbox">
              <input
                type="checkbox"
                checked={selectedDocuments.has(doc.id)}
                onChange={(e) => {
                  e.stopPropagation();
                  handleDocumentSelect(doc, e.target.checked);
                }}
              />
            </div>
            
            <div className="list-item__icon">
              <span style={{ color: DOCUMENT_TYPES[doc.type].color }}>
                {DOCUMENT_TYPES[doc.type].icon}
              </span>
            </div>
            
            <div className="list-item__content">
              <h4 className="list-item__title">{doc.title}</h4>
              <p className="list-item__excerpt">{truncateText(doc.content, 100)}</p>
            </div>
            
            <div className="list-item__meta">
              <span className="list-item__type">{DOCUMENT_TYPES[doc.type].label}</span>
              <span className="list-item__date">{formatDate(doc.updated_at)}</span>
            </div>
            
            <div className="list-item__actions">
              <button onClick={(e) => { e.stopPropagation(); setEditingDocument(doc); }}>Edit</button>
              <button onClick={(e) => { e.stopPropagation(); handleDuplicate(doc.id); }}>Duplicate</button>
            </div>
          </div>
        ))}
      </div>
    );
  };
  
  const renderTableView = () => {
    return (
      <div className="document-table-container">
        <table className="document-table">
          <thead>
            <tr>
              <th className="table-checkbox">
                <input
                  type="checkbox"
                  checked={selectedDocuments.size === documents.length && documents.length > 0}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                />
              </th>
              <th>Title</th>
              <th>Type</th>
              <th>Tags</th>
              <th>Author</th>
              <th>Modified</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSortedDocuments.map(doc => (
              <tr 
                key={doc.id}
                className={selectedDocuments.has(doc.id) ? 'table-row--selected' : ''}
                onClick={() => onDocumentOpen?.(doc)}
              >
                <td className="table-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedDocuments.has(doc.id)}
                    onChange={(e) => {
                      e.stopPropagation();
                      handleDocumentSelect(doc, e.target.checked);
                    }}
                  />
                </td>
                <td className="table-title">
                  <div className="title-with-icon">
                    <span className="table-icon" style={{ color: DOCUMENT_TYPES[doc.type].color }}>
                      {DOCUMENT_TYPES[doc.type].icon}
                    </span>
                    <span className="title-text">{doc.title}</span>
                  </div>
                </td>
                <td>
                  <span className="type-badge" style={{ background: DOCUMENT_TYPES[doc.type].color }}>
                    {DOCUMENT_TYPES[doc.type].label}
                  </span>
                </td>
                <td>
                  <div className="table-tags">
                    {doc.tags.slice(0, 2).map(tag => (
                      <span key={tag} className="tag tag--small">{tag}</span>
                    ))}
                    {doc.tags.length > 2 && (
                      <span className="tag tag--small tag--more">+{doc.tags.length - 2}</span>
                    )}
                  </div>
                </td>
                <td>{doc.author || '-'}</td>
                <td>{formatDate(doc.updated_at)}</td>
                <td className="table-actions">
                  <button 
                    onClick={(e) => { e.stopPropagation(); setEditingDocument(doc); }}
                    className="action-btn"
                  >
                    Edit
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDuplicate(doc.id); }}
                    className="action-btn"
                  >
                    Duplicate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };
  
  return (
    <div className={`document-dashboard ${className}`}>
      {/* Header */}
      <div className="dashboard-header">
        <h2 className="dashboard-title">Documents</h2>
        
        <div className="dashboard-actions">
          <button 
            onClick={() => setShowCreateModal(true)}
            className="btn btn--primary"
          >
            + New Document
          </button>
        </div>
      </div>
      
      {/* Toolbar */}
      <div className="dashboard-toolbar">
        <div className="toolbar-left">
          <div className="search-container">
            <input
              type="text"
              placeholder="Search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>
          
          {showFilters && (
            <div className="filters">
              <select 
                multiple 
                value={Array.from(selectedTypes)}
                onChange={(e) => setSelectedTypes(new Set(Array.from(e.target.selectedOptions, opt => opt.value)))}
                className="filter-select"
              >
                <option value="" disabled>Filter by type...</option>
                {Object.entries(DOCUMENT_TYPES).map(([type, config]) => (
                  <option key={type} value={type}>{config.label}</option>
                ))}
              </select>
              
              <select 
                multiple 
                value={Array.from(selectedTags)}
                onChange={(e) => setSelectedTags(new Set(Array.from(e.target.selectedOptions, opt => opt.value)))}
                className="filter-select"
              >
                <option value="" disabled>Filter by tags...</option>
                {availableTags.map(tag => (
                  <option key={tag} value={tag}>{tag}</option>
                ))}
              </select>
            </div>
          )}
        </div>
        
        <div className="toolbar-right">
          <select 
            value={`${sortBy}:${sortDirection}`}
            onChange={(e) => {
              const [field, direction] = e.target.value.split(':');
              setSortBy(field);
              setSortDirection(direction);
            }}
            className="sort-select"
          >
            {SORT_OPTIONS.map(option => (
              <option key={`${option.value}:${option.direction}`} value={`${option.value}:${option.direction}`}>
                {option.label} ({option.direction === 'asc' ? '↑' : '↓'})
              </option>
            ))}
          </select>
          
          <div className="view-mode-switcher">
            {Object.entries(VIEW_MODES).map(([mode, config]) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`view-mode-btn ${viewMode === mode ? 'view-mode-btn--active' : ''}`}
                title={config.label}
              >
                {config.icon}
              </button>
            ))}
          </div>
        </div>
      </div>
      
      {/* Batch Actions */}
      {showBatchActions && selectedDocuments.size > 0 && (
        <div className="batch-actions">
          <span className="batch-count">
            {selectedDocuments.size} document{selectedDocuments.size !== 1 ? 's' : ''} selected
          </span>
          
          <div className="batch-buttons">
            <button 
              onClick={handleBatchDelete}
              className="btn btn--danger"
            >
              Delete Selected
            </button>
            
            <button 
              onClick={() => setSelectedDocuments(new Set())}
              className="btn btn--secondary"
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}
      
      {/* Content */}
      <div className="dashboard-content">
        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading documents...</p>
          </div>
        ) : error ? (
          <div className="error-state">
            <h3>Error loading documents</h3>
            <p>{error}</p>
            <button onClick={refetch} className="btn btn--primary">Retry</button>
          </div>
        ) : documents.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📄</div>
            <h3>No documents found</h3>
            <p>Start by creating your first document or adjust your filters.</p>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="btn btn--primary"
            >
              Create Document
            </button>
          </div>
        ) : (
          <>
            {viewMode === 'grid' && (
              <div className="documents-grid">
                {filteredAndSortedDocuments.map(renderDocumentCard)}
              </div>
            )}
            
            {viewMode === 'list' && renderListView()}
            
            {viewMode === 'table' && renderTableView()}
          </>
        )}
      </div>
      
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="dashboard-pagination">
          <div className="pagination-info">
            Showing {((page - 1) * pageSize) + 1}-{Math.min(page * pageSize, totalCount)} of {totalCount} documents
          </div>
          
          <div className="pagination-controls">
            <button 
              onClick={() => setPage(page - 1)}
              disabled={!hasPrevPage}
              className="pagination-btn"
            >
              ← Previous
            </button>
            
            <span className="pagination-pages">
              Page {page} of {totalPages}
            </span>
            
            <button 
              onClick={() => setPage(page + 1)}
              disabled={!hasNextPage}
              className="pagination-btn"
            >
              Next →
            </button>
          </div>
        </div>
      )}
      
      {/* Modals */}
      {showCreateModal && (
        <DocumentModal
          onClose={() => setShowCreateModal(false)}
          onSave={handleCreateDocument}
          availableTags={availableTags}
        />
      )}
      
      {editingDocument && (
        <DocumentModal
          document={editingDocument}
          onClose={() => setEditingDocument(null)}
          onSave={handleUpdateDocument}
          availableTags={availableTags}
        />
      )}
      
      <style jsx>{`
        .document-dashboard {
          display: flex;
          flex-direction: column;
          height: 100%;
          background: white;
          border-radius: 12px;
          overflow: hidden;
        }
        
        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 24px;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .dashboard-title {
          margin: 0;
          font-size: 24px;
          font-weight: 600;
          color: #111827;
        }
        
        .dashboard-actions {
          display: flex;
          gap: 12px;
        }
        
        .dashboard-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 24px;
          background: #f9fafb;
          border-bottom: 1px solid #e5e7eb;
          flex-wrap: wrap;
          gap: 16px;
        }
        
        .toolbar-left,
        .toolbar-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .search-container {
          position: relative;
        }
        
        .search-input {
          width: 300px;
          padding: 8px 12px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 14px;
        }
        
        .filters {
          display: flex;
          gap: 8px;
        }
        
        .filter-select,
        .sort-select {
          padding: 8px 12px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 14px;
          background: white;
        }
        
        .view-mode-switcher {
          display: flex;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          overflow: hidden;
        }
        
        .view-mode-btn {
          padding: 8px 12px;
          border: none;
          background: white;
          cursor: pointer;
          font-size: 16px;
          transition: all 0.2s ease;
        }
        
        .view-mode-btn--active {
          background: #3b82f6;
          color: white;
        }
        
        .view-mode-btn:hover {
          background: #f3f4f6;
        }
        
        .view-mode-btn--active:hover {
          background: #2563eb;
        }
        
        .batch-actions {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 24px;
          background: #fef3c7;
          border-bottom: 1px solid #fbbf24;
        }
        
        .batch-count {
          font-weight: 500;
          color: #92400e;
        }
        
        .batch-buttons {
          display: flex;
          gap: 8px;
        }
        
        .dashboard-content {
          flex: 1;
          padding: 24px;
          overflow-y: auto;
        }
        
        .documents-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 20px;
        }
        
        .document-card {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 16px;
          cursor: pointer;
          transition: all 0.2s ease;
          position: relative;
        }
        
        .document-card:hover {
          border-color: #3b82f6;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        }
        
        .document-card--selected {
          border-color: #3b82f6;
          background: #eff6ff;
        }
        
        .document-card__header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }
        
        .document-card__type {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          font-weight: 500;
        }
        
        .document-card__icon {
          font-size: 16px;
        }
        
        .document-card__actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .document-card__checkbox {
          margin: 0;
        }
        
        .document-card__menu {
          position: relative;
        }
        
        .menu-trigger {
          background: none;
          border: none;
          font-size: 16px;
          cursor: pointer;
          padding: 4px;
          color: #6b7280;
        }
        
        .menu-dropdown {
          position: absolute;
          top: 100%;
          right: 0;
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          z-index: 10;
          min-width: 120px;
          display: none;
        }
        
        .menu-dropdown button {
          width: 100%;
          padding: 8px 12px;
          border: none;
          background: none;
          text-align: left;
          cursor: pointer;
          font-size: 14px;
        }
        
        .menu-dropdown button:hover {
          background: #f3f4f6;
        }
        
        .menu-item--danger {
          color: #ef4444;
        }
        
        .document-card__title {
          margin: 0 0 8px 0;
          font-size: 16px;
          font-weight: 600;
          color: #111827;
        }
        
        .document-card__excerpt {
          margin: 0 0 12px 0;
          color: #6b7280;
          font-size: 14px;
          line-height: 1.5;
        }
        
        .document-card__tags {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
          margin-bottom: 12px;
        }
        
        .tag {
          padding: 2px 8px;
          background: #f3f4f6;
          border-radius: 12px;
          font-size: 12px;
          color: #374151;
        }
        
        .tag--small {
          font-size: 10px;
          padding: 1px 6px;
        }
        
        .tag--more {
          background: #e5e7eb;
          color: #6b7280;
        }
        
        .document-card__footer {
          border-top: 1px solid #f3f4f6;
          padding-top: 12px;
        }
        
        .document-card__meta {
          display: flex;
          flex-direction: column;
          gap: 4px;
          font-size: 12px;
          color: #6b7280;
        }
        
        .meta-item {
          display: flex;
          justify-content: space-between;
        }
        
        .meta-label {
          font-weight: 500;
        }
        
        .loading-state,
        .error-state,
        .empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 48px;
          text-align: center;
        }
        
        .spinner {
          width: 32px;
          height: 32px;
          border: 3px solid #f3f4f6;
          border-left: 3px solid #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin-bottom: 16px;
        }
        
        .empty-icon {
          font-size: 48px;
          margin-bottom: 16px;
          opacity: 0.5;
        }
        
        .dashboard-pagination {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 24px;
          border-top: 1px solid #e5e7eb;
        }
        
        .pagination-info {
          color: #6b7280;
          font-size: 14px;
        }
        
        .pagination-controls {
          display: flex;
          align-items: center;
          gap: 16px;
        }
        
        .pagination-btn {
          padding: 8px 16px;
          border: 1px solid #d1d5db;
          background: white;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
        }
        
        .pagination-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        
        .pagination-pages {
          color: #6b7280;
          font-size: 14px;
        }
        
        .btn {
          padding: 8px 16px;
          border-radius: 6px;
          border: none;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          font-size: 14px;
        }
        
        .btn--primary {
          background: #3b82f6;
          color: white;
        }
        
        .btn--secondary {
          background: #f3f4f6;
          color: #374151;
        }
        
        .btn--danger {
          background: #ef4444;
          color: white;
        }
        
        .btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }
        
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        
        /* List and Table View Styles */
        .document-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        
        .document-list-item {
          display: flex;
          align-items: center;
          padding: 12px;
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s ease;
          gap: 12px;
        }
        
        .document-list-item:hover {
          border-color: #3b82f6;
          background: #f8fafc;
        }
        
        .document-list-item--selected {
          border-color: #3b82f6;
          background: #eff6ff;
        }
        
        .list-item__content {
          flex: 1;
        }
        
        .list-item__title {
          margin: 0 0 4px 0;
          font-size: 16px;
          font-weight: 600;
        }
        
        .list-item__excerpt {
          margin: 0;
          color: #6b7280;
          font-size: 14px;
        }
        
        .list-item__meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
        }
        
        .list-item__type {
          font-size: 12px;
          color: #6b7280;
        }
        
        .list-item__date {
          font-size: 12px;
          color: #9ca3af;
        }
        
        .document-table-container {
          overflow-x: auto;
        }
        
        .document-table {
          width: 100%;
          border-collapse: collapse;
        }
        
        .document-table th,
        .document-table td {
          padding: 12px;
          text-align: left;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .document-table th {
          background: #f9fafb;
          font-weight: 600;
          color: #374151;
        }
        
        .document-table tr:hover {
          background: #f8fafc;
        }
        
        .table-row--selected {
          background: #eff6ff;
        }
        
        .table-checkbox {
          width: 40px;
        }
        
        .title-with-icon {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .table-icon {
          font-size: 16px;
        }
        
        .type-badge {
          padding: 2px 8px;
          border-radius: 12px;
          font-size: 12px;
          color: white;
        }
        
        .table-tags {
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
        }
        
        .table-actions {
          display: flex;
          gap: 8px;
        }
        
        .action-btn {
          padding: 4px 8px;
          border: 1px solid #d1d5db;
          background: white;
          border-radius: 4px;
          font-size: 12px;
          cursor: pointer;
        }
        
        @media (max-width: 768px) {
          .dashboard-toolbar {
            flex-direction: column;
            align-items: stretch;
          }
          
          .toolbar-left,
          .toolbar-right {
            justify-content: center;
          }
          
          .search-input {
            width: 100%;
          }
          
          .documents-grid {
            grid-template-columns: 1fr;
          }
          
          .dashboard-pagination {
            flex-direction: column;
            gap: 12px;
            text-align: center;
          }
        }
      `}</style>
    </div>
  );
};

// Document Modal Component (simplified - would be a separate file)
const DocumentModal = ({ document = null, onClose, onSave, availableTags }) => {
  const [formData, setFormData] = useState({
    title: document?.title || '',
    content: document?.content || '',
    type: document?.type || 'note',
    tags: document?.tags || [],
    author: document?.author || ''
  });
  
  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...document, ...formData });
  };
  
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{document ? 'Edit Document' : 'New Document'}</h3>
          <button onClick={onClose} className="modal-close">×</button>
        </div>
        
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-row">
            <label>
              Title:
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
            </label>
            
            <label>
              Type:
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              >
                {Object.entries(DOCUMENT_TYPES).map(([type, config]) => (
                  <option key={type} value={type}>{config.label}</option>
                ))}
              </select>
            </label>
          </div>
          
          <label>
            Content:
            <textarea
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              rows={10}
              required
            />
          </label>
          
          <div className="form-actions">
            <button type="button" onClick={onClose} className="btn btn--secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              {document ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
        
        <style jsx>{`
          .modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
          }
          
          .modal-content {
            background: white;
            border-radius: 8px;
            width: 90vw;
            max-width: 600px;
            max-height: 90vh;
            overflow-y: auto;
          }
          
          .modal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 20px;
            border-bottom: 1px solid #e5e7eb;
          }
          
          .modal-close {
            background: none;
            border: none;
            font-size: 24px;
            cursor: pointer;
            color: #6b7280;
          }
          
          .modal-form {
            padding: 20px;
          }
          
          .form-row {
            display: grid;
            grid-template-columns: 2fr 1fr;
            gap: 16px;
          }
          
          .modal-form label {
            display: flex;
            flex-direction: column;
            margin-bottom: 16px;
            font-weight: 500;
            color: #374151;
          }
          
          .modal-form input,
          .modal-form select,
          .modal-form textarea {
            margin-top: 4px;
            padding: 8px 12px;
            border: 1px solid #d1d5db;
            border-radius: 6px;
            font-size: 14px;
          }
          
          .form-actions {
            display: flex;
            justify-content: flex-end;
            gap: 12px;
            margin-top: 20px;
          }
        `}</style>
      </div>
    </div>
  );
};

export default DocumentDashboard;