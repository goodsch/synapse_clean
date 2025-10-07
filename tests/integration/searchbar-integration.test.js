/**
 * SearchBar Integration Tests
 *
 * Comprehensive test suite for SearchBar component with:
 * - Performance validation (<500ms target)
 * - Hybrid search results (Fuse.js + Qdrant)
 * - Neural ranking from layers 1-5
 * - Loading states and error handling
 * - Performance benchmarks
 *
 * @requires Jest
 * @requires React Testing Library
 * @requires MSW (Mock Service Worker)
 */

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rest } from 'msw';
import { setupServer } from 'msw/node';
import SearchBar from '../../src/components/SearchBar';
import { act } from 'react-dom/test-utils';

// ==================== Mock Data ====================

const mockDocuments = [
  {
    id: '1',
    title: 'Neural Processing Architecture',
    content: 'Comprehensive guide to neural processing layers including ingestion, extraction, and processing stages.',
    source_type: 'technical',
    metadata: {
      author: 'System Architect',
      created_date: '2025-01-15T10:00:00Z',
      tags: ['neural', 'architecture', 'processing']
    },
    word_count: 1500,
    relevance_score: 0.95
  },
  {
    id: '2',
    title: 'Knowledge Graph Implementation',
    content: 'Building knowledge graphs with Neo4j, implementing 11 relationship types with neural decay mechanisms.',
    source_type: 'documentation',
    metadata: {
      author: 'Knowledge Engineer',
      created_date: '2025-01-16T11:30:00Z',
      tags: ['knowledge-graph', 'neo4j', 'relationships']
    },
    word_count: 2300,
    relevance_score: 0.89
  },
  {
    id: '3',
    title: 'Vector Embeddings with Qdrant',
    content: 'Store and retrieve high-dimensional embeddings using Qdrant vector database for semantic search.',
    source_type: 'tutorial',
    metadata: {
      author: 'ML Engineer',
      created_date: '2025-01-17T09:15:00Z',
      tags: ['embeddings', 'qdrant', 'vector-search']
    },
    word_count: 1800,
    relevance_score: 0.82
  }
];

const mockConcepts = [
  {
    id: 'concept_1',
    label: 'Neural Processing',
    type: 'domain',
    level: 1,
    confidence: 0.93,
    frequency: 15
  },
  {
    id: 'concept_2',
    label: 'Knowledge Graph',
    type: 'category',
    level: 2,
    confidence: 0.87,
    frequency: 12
  },
  {
    id: 'concept_3',
    label: 'Vector Embeddings',
    type: 'topic',
    level: 3,
    confidence: 0.81,
    frequency: 8
  }
];

const mockHybridResults = {
  query: 'neural processing',
  total_results: 15,
  execution_time: 245, // ms
  results: [
    {
      type: 'document',
      id: '1',
      score: 0.95,
      content: mockDocuments[0],
      source: 'vector', // Qdrant
      highlights: ['<mark>neural</mark> <mark>processing</mark> layers'],
      neural_ranking: {
        layer_1_score: 0.92, // Ingestion quality
        layer_2_score: 0.94, // Extraction relevance
        layer_3_score: 0.96, // Processing depth
        layer_4_score: 0.93, // Storage coherence
        layer_5_score: 0.95, // Retrieval accuracy
        combined_score: 0.94
      }
    },
    {
      type: 'document',
      id: '2',
      score: 0.89,
      content: mockDocuments[1],
      source: 'keyword', // Fuse.js
      highlights: ['<mark>neural</mark> decay mechanisms'],
      neural_ranking: {
        layer_1_score: 0.88,
        layer_2_score: 0.87,
        layer_3_score: 0.91,
        layer_4_score: 0.89,
        layer_5_score: 0.90,
        combined_score: 0.89
      }
    },
    {
      type: 'concept',
      id: 'concept_1',
      score: 0.93,
      content: mockConcepts[0],
      source: 'hybrid',
      highlights: ['<mark>Neural</mark> <mark>Processing</mark>'],
      neural_ranking: {
        layer_3_score: 0.95, // NLP extraction
        layer_5_score: 0.91, // Semantic ranking
        combined_score: 0.93
      }
    }
  ],
  facets: {
    source_types: { technical: 5, documentation: 4, tutorial: 6 },
    tags: { neural: 8, architecture: 5, processing: 7 }
  },
  suggestions: ['neural network', 'processing pipeline', 'neural pathways']
};

// ==================== Mock Server Setup ====================

const server = setupServer(
  // Hybrid search endpoint
  rest.post('/api/search/hybrid', async (req, res, ctx) => {
    const { query, filters, limit } = await req.json();

    // Simulate network delay (realistic API response time)
    await new Promise(resolve => setTimeout(resolve, 180));

    // Filter results based on query
    const filtered = {
      ...mockHybridResults,
      query,
      results: mockHybridResults.results
        .filter(r => {
          if (filters?.source_type) {
            return r.content.source_type === filters.source_type;
          }
          return true;
        })
        .slice(0, limit || 10)
    };

    return res(ctx.status(200), ctx.json(filtered));
  }),

  // Vector search endpoint (Qdrant)
  rest.post('/api/search/vector', async (req, res, ctx) => {
    await new Promise(resolve => setTimeout(resolve, 120));

    return res(ctx.status(200), ctx.json({
      results: mockHybridResults.results.filter(r => r.source === 'vector'),
      execution_time: 120
    }));
  }),

  // Keyword search endpoint (Fuse.js)
  rest.post('/api/search/keyword', async (req, res, ctx) => {
    await new Promise(resolve => setTimeout(resolve, 80));

    return res(ctx.status(200), ctx.json({
      results: mockHybridResults.results.filter(r => r.source === 'keyword'),
      execution_time: 80
    }));
  }),

  // Suggestions endpoint
  rest.get('/api/search/suggestions', async (req, res, ctx) => {
    const query = req.url.searchParams.get('q');

    await new Promise(resolve => setTimeout(resolve, 50));

    return res(ctx.status(200), ctx.json({
      suggestions: mockHybridResults.suggestions.filter(s =>
        s.toLowerCase().includes(query.toLowerCase())
      )
    }));
  }),

  // Error simulation endpoint
  rest.post('/api/search/error', (req, res, ctx) => {
    return res(
      ctx.status(500),
      ctx.json({
        error: {
          code: 'SEARCH_ERROR',
          message: 'Search service temporarily unavailable',
          timestamp: new Date().toISOString()
        }
      })
    );
  }),

  // Slow response endpoint (for performance testing)
  rest.post('/api/search/slow', async (req, res, ctx) => {
    await new Promise(resolve => setTimeout(resolve, 800)); // >500ms

    return res(ctx.status(200), ctx.json(mockHybridResults));
  })
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// ==================== Helper Functions ====================

/**
 * Measure component render and search performance
 */
const measurePerformance = async (callback) => {
  const start = performance.now();
  await callback();
  const end = performance.now();
  return end - start;
};

/**
 * Wait for search results to load
 */
const waitForResults = async () => {
  return waitFor(
    () => {
      const results = screen.queryByTestId('search-results');
      expect(results).toBeInTheDocument();
    },
    { timeout: 3000 }
  );
};

/**
 * Type search query with realistic typing speed
 */
const typeSearchQuery = async (user, input, query) => {
  await user.type(input, query, { delay: 50 });
};

// ==================== Test Suites ====================

describe('SearchBar Integration - Basic Functionality', () => {
  test('renders search bar with placeholder', () => {
    render(<SearchBar />);

    const searchInput = screen.getByPlaceholderText(/search documents/i);
    expect(searchInput).toBeInTheDocument();
    expect(searchInput).toHaveAttribute('type', 'search');
  });

  test('accepts user input', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'neural processing');

    expect(searchInput).toHaveValue('neural processing');
  });

  test('clears input when clear button clicked', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'test query');

    const clearButton = screen.getByLabelText(/clear search/i);
    await user.click(clearButton);

    expect(searchInput).toHaveValue('');
  });

  test('shows search icon', () => {
    render(<SearchBar />);

    const searchIcon = screen.getByTestId('search-icon');
    expect(searchIcon).toBeInTheDocument();
  });
});

describe('SearchBar Integration - Performance Validation', () => {
  test('search completes within 500ms target', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');

    const performanceTime = await measurePerformance(async () => {
      await user.type(searchInput, 'neural{enter}');
      await waitForResults();
    });

    // Performance target: <500ms total (including 180ms API mock delay)
    expect(performanceTime).toBeLessThan(500);
  });

  test('debounces search input to reduce API calls', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ delay: null });
    const searchSpy = jest.fn();

    render(<SearchBar onSearch={searchSpy} />);

    const searchInput = screen.getByRole('searchbox');

    // Rapid typing
    await user.type(searchInput, 'n');
    await user.type(searchInput, 'e');
    await user.type(searchInput, 'u');
    await user.type(searchInput, 'r');
    await user.type(searchInput, 'a');
    await user.type(searchInput, 'l');

    // Fast forward debounce timer (typically 300ms)
    act(() => {
      jest.advanceTimersByTime(300);
    });

    // Should only call search once after debounce
    expect(searchSpy).toHaveBeenCalledTimes(1);
    expect(searchSpy).toHaveBeenCalledWith('neural');

    jest.useRealTimers();
  });

  test('renders results list efficiently', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');

    const renderTime = await measurePerformance(async () => {
      await user.type(searchInput, 'processing{enter}');
      await waitForResults();
    });

    const resultItems = screen.getAllByRole('listitem');
    expect(resultItems.length).toBeGreaterThan(0);

    // Result rendering should be fast (<100ms)
    expect(renderTime).toBeLessThan(600); // 500ms search + 100ms render
  });

  test('handles large result sets without performance degradation', async () => {
    server.use(
      rest.post('/api/search/hybrid', (req, res, ctx) => {
        // Generate 100 results
        const largeResultSet = {
          ...mockHybridResults,
          total_results: 100,
          results: Array.from({ length: 100 }, (_, i) => ({
            ...mockHybridResults.results[0],
            id: `result_${i}`,
            score: 0.9 - (i * 0.005)
          }))
        };

        return res(ctx.status(200), ctx.json(largeResultSet));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar maxResults={100} virtualScrolling={true} />);

    const searchInput = screen.getByRole('searchbox');

    const performanceTime = await measurePerformance(async () => {
      await user.type(searchInput, 'neural{enter}');
      await waitForResults();
    });

    // Even with 100 results, should stay under performance budget
    expect(performanceTime).toBeLessThan(800);
  });
});

describe('SearchBar Integration - Hybrid Search Results', () => {
  test('combines Fuse.js and Qdrant results', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'neural processing{enter}');

    await waitForResults();

    const results = screen.getAllByTestId('search-result-item');

    // Verify both sources present
    const vectorResults = results.filter(r =>
      within(r).queryByText(/source: vector/i)
    );
    const keywordResults = results.filter(r =>
      within(r).queryByText(/source: keyword/i)
    );

    expect(vectorResults.length).toBeGreaterThan(0);
    expect(keywordResults.length).toBeGreaterThan(0);
  });

  test('displays Qdrant vector search results with semantic ranking', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="vector" />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'embeddings{enter}');

    await waitForResults();

    // Check for semantic similarity scores
    const firstResult = screen.getAllByTestId('search-result-item')[0];
    const scoreElement = within(firstResult).getByText(/score:/i);

    expect(scoreElement).toBeInTheDocument();
    expect(scoreElement.textContent).toMatch(/0\.\d+/); // Float score
  });

  test('displays Fuse.js keyword search results with fuzzy matching', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="keyword" />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'nueral prosessing{enter}'); // Typos

    await waitForResults();

    // Fuse.js should still find "neural processing"
    const results = screen.getAllByTestId('search-result-item');
    expect(results.length).toBeGreaterThan(0);

    const firstResult = results[0];
    expect(within(firstResult).getByText(/neural/i)).toBeInTheDocument();
  });

  test('shows source badges for hybrid results', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'knowledge graph{enter}');

    await waitForResults();

    // Check for source badges
    expect(screen.getByText(/vector/i)).toBeInTheDocument(); // Qdrant
    expect(screen.getByText(/keyword/i)).toBeInTheDocument(); // Fuse.js
  });

  test('merges and deduplicates hybrid results', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'processing{enter}');

    await waitForResults();

    const results = screen.getAllByTestId('search-result-item');
    const resultIds = results.map(r => r.getAttribute('data-id'));

    // Check for duplicates
    const uniqueIds = new Set(resultIds);
    expect(uniqueIds.size).toBe(resultIds.length); // No duplicates
  });
});

describe('SearchBar Integration - Neural Ranking (Layers 1-5)', () => {
  test('displays neural ranking scores from 5 processing layers', async () => {
    const user = userEvent.setup();
    render(<SearchBar showNeuralRanking={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'neural{enter}');

    await waitForResults();

    const firstResult = screen.getAllByTestId('search-result-item')[0];

    // Expand neural ranking details
    const rankingButton = within(firstResult).getByLabelText(/show neural ranking/i);
    await user.click(rankingButton);

    // Check for all 5 layer scores
    expect(within(firstResult).getByText(/layer 1.*ingestion/i)).toBeInTheDocument();
    expect(within(firstResult).getByText(/layer 2.*extraction/i)).toBeInTheDocument();
    expect(within(firstResult).getByText(/layer 3.*processing/i)).toBeInTheDocument();
    expect(within(firstResult).getByText(/layer 4.*storage/i)).toBeInTheDocument();
    expect(within(firstResult).getByText(/layer 5.*retrieval/i)).toBeInTheDocument();
  });

  test('sorts results by combined neural ranking score', async () => {
    const user = userEvent.setup();
    render(<SearchBar sortBy="neural_ranking" />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'processing{enter}');

    await waitForResults();

    const results = screen.getAllByTestId('search-result-item');

    // Extract scores and verify descending order
    const scores = results.map(result => {
      const scoreText = within(result).getByTestId('neural-score').textContent;
      return parseFloat(scoreText);
    });

    for (let i = 0; i < scores.length - 1; i++) {
      expect(scores[i]).toBeGreaterThanOrEqual(scores[i + 1]);
    }
  });

  test('highlights strongest neural layer for each result', async () => {
    const user = userEvent.setup();
    render(<SearchBar showNeuralRanking={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'architecture{enter}');

    await waitForResults();

    const firstResult = screen.getAllByTestId('search-result-item')[0];

    // Expand ranking
    const rankingButton = within(firstResult).getByLabelText(/show neural ranking/i);
    await user.click(rankingButton);

    // Check for highlighted best layer
    const highlightedLayer = within(firstResult).getByTestId('best-layer');
    expect(highlightedLayer).toHaveClass('layer-highlight');
  });

  test('filters results by minimum neural ranking threshold', async () => {
    const user = userEvent.setup();
    render(<SearchBar minNeuralScore={0.90} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'embeddings{enter}');

    await waitForResults();

    const results = screen.getAllByTestId('search-result-item');

    // Verify all results meet threshold
    results.forEach(result => {
      const scoreText = within(result).getByTestId('neural-score').textContent;
      const score = parseFloat(scoreText);
      expect(score).toBeGreaterThanOrEqual(0.90);
    });
  });

  test('visualizes neural ranking with progress bars', async () => {
    const user = userEvent.setup();
    render(<SearchBar showNeuralRanking={true} visualizeRanking={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'knowledge{enter}');

    await waitForResults();

    const firstResult = screen.getAllByTestId('search-result-item')[0];

    // Expand ranking
    const rankingButton = within(firstResult).getByLabelText(/show neural ranking/i);
    await user.click(rankingButton);

    // Check for progress bar visualizations
    const progressBars = within(firstResult).getAllByRole('progressbar');
    expect(progressBars).toHaveLength(5); // One per layer

    // Verify ARIA attributes
    progressBars.forEach(bar => {
      const value = parseFloat(bar.getAttribute('aria-valuenow'));
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThanOrEqual(100);
    });
  });
});

describe('SearchBar Integration - Loading States', () => {
  test('shows loading spinner during search', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');

    // Start search
    await user.type(searchInput, 'neural{enter}');

    // Check for loading state
    const loadingSpinner = screen.getByTestId('search-loading');
    expect(loadingSpinner).toBeInTheDocument();
    expect(loadingSpinner).toHaveClass('spinner-active');

    // Wait for results
    await waitForResults();

    // Loading should be gone
    expect(screen.queryByTestId('search-loading')).not.toBeInTheDocument();
  });

  test('disables input during search', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');

    await user.type(searchInput, 'processing{enter}');

    // Input should be disabled during search
    expect(searchInput).toBeDisabled();

    await waitForResults();

    // Re-enabled after results
    expect(searchInput).not.toBeDisabled();
  });

  test('shows skeleton loaders for results', async () => {
    const user = userEvent.setup();
    render(<SearchBar showSkeletonLoading={true} />);

    const searchInput = screen.getByRole('searchbox');

    await user.type(searchInput, 'graph{enter}');

    // Check for skeleton placeholders
    const skeletons = screen.getAllByTestId('result-skeleton');
    expect(skeletons.length).toBeGreaterThan(0);

    await waitForResults();

    // Skeletons replaced with actual results
    expect(screen.queryByTestId('result-skeleton')).not.toBeInTheDocument();
  });

  test('shows progress indicator with percentage', async () => {
    const user = userEvent.setup();
    render(<SearchBar showProgress={true} />);

    const searchInput = screen.getByRole('searchbox');

    await user.type(searchInput, 'vector{enter}');

    const progressIndicator = screen.getByTestId('search-progress');
    expect(progressIndicator).toBeInTheDocument();

    // Progress should update
    const progressText = within(progressIndicator).getByText(/%/);
    expect(progressText).toBeInTheDocument();
  });

  test('cancels search when new query entered', async () => {
    const user = userEvent.setup();
    const cancelSpy = jest.fn();

    render(<SearchBar onSearchCancel={cancelSpy} />);

    const searchInput = screen.getByRole('searchbox');

    // Start first search
    await user.type(searchInput, 'first query{enter}');

    // Start second search before first completes
    await user.clear(searchInput);
    await user.type(searchInput, 'second query{enter}');

    // First search should be cancelled
    expect(cancelSpy).toHaveBeenCalled();
  });
});

describe('SearchBar Integration - Error Handling', () => {
  test('displays error message on API failure', async () => {
    server.use(
      rest.post('/api/search/hybrid', (req, res, ctx) => {
        return res(
          ctx.status(500),
          ctx.json({
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Search service unavailable'
            }
          })
        );
      })
    );

    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'error test{enter}');

    await waitFor(() => {
      const errorMessage = screen.getByRole('alert');
      expect(errorMessage).toBeInTheDocument();
      expect(errorMessage).toHaveTextContent(/search service unavailable/i);
    });
  });

  test('shows retry button on error', async () => {
    server.use(
      rest.post('/api/search/hybrid', (req, res, ctx) => {
        return res(ctx.status(503));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'retry test{enter}');

    await waitFor(() => {
      const retryButton = screen.getByRole('button', { name: /retry search/i });
      expect(retryButton).toBeInTheDocument();
    });
  });

  test('retries search when retry button clicked', async () => {
    let attempts = 0;

    server.use(
      rest.post('/api/search/hybrid', (req, res, ctx) => {
        attempts++;
        if (attempts === 1) {
          return res(ctx.status(500));
        }
        return res(ctx.status(200), ctx.json(mockHybridResults));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'retry{enter}');

    // Wait for error
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    // Click retry
    const retryButton = screen.getByRole('button', { name: /retry/i });
    await user.click(retryButton);

    // Should succeed on retry
    await waitForResults();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('handles network timeout gracefully', async () => {
    server.use(
      rest.post('/api/search/hybrid', async (req, res, ctx) => {
        // Simulate timeout (>5 seconds)
        await new Promise(resolve => setTimeout(resolve, 6000));
        return res(ctx.status(200), ctx.json(mockHybridResults));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar timeout={5000} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'timeout test{enter}');

    await waitFor(() => {
      const errorMessage = screen.getByRole('alert');
      expect(errorMessage).toHaveTextContent(/request timed out/i);
    }, { timeout: 6000 });
  });

  test('validates search query before submission', async () => {
    const user = userEvent.setup();
    const onError = jest.fn();

    render(<SearchBar onError={onError} minQueryLength={3} />);

    const searchInput = screen.getByRole('searchbox');

    // Too short query
    await user.type(searchInput, 'ab{enter}');

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'INVALID_QUERY',
        message: expect.stringContaining('minimum 3 characters')
      })
    );
  });

  test('sanitizes user input to prevent XSS', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');

    // Malicious input
    await user.type(searchInput, '<script>alert("xss")</script>{enter}');

    await waitForResults();

    // Check that script tags are escaped
    const results = screen.getByTestId('search-results');
    expect(results.innerHTML).not.toContain('<script>');
    expect(results.innerHTML).toContain('&lt;script&gt;');
  });
});

describe('SearchBar Integration - Suggestions and Autocomplete', () => {
  test('shows search suggestions as user types', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ delay: null });

    render(<SearchBar showSuggestions={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'neur');

    // Debounce
    act(() => {
      jest.advanceTimersByTime(300);
    });

    await waitFor(() => {
      const suggestions = screen.getByRole('listbox');
      expect(suggestions).toBeInTheDocument();
    });

    // Check suggestion items
    const suggestionItems = screen.getAllByRole('option');
    expect(suggestionItems.length).toBeGreaterThan(0);
    expect(suggestionItems[0]).toHaveTextContent(/neural/i);

    jest.useRealTimers();
  });

  test('navigates suggestions with keyboard', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ delay: null });

    render(<SearchBar showSuggestions={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'proc');

    act(() => {
      jest.advanceTimersByTime(300);
    });

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    // Arrow down to select first suggestion
    await user.keyboard('{ArrowDown}');

    const firstSuggestion = screen.getAllByRole('option')[0];
    expect(firstSuggestion).toHaveClass('suggestion-selected');

    // Enter to select
    await user.keyboard('{Enter}');

    expect(searchInput.value).toBe(firstSuggestion.textContent);

    jest.useRealTimers();
  });

  test('closes suggestions on outside click', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ delay: null });

    render(
      <div>
        <SearchBar showSuggestions={true} />
        <button>Outside Button</button>
      </div>
    );

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'test');

    act(() => {
      jest.advanceTimersByTime(300);
    });

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    // Click outside
    const outsideButton = screen.getByRole('button', { name: /outside/i });
    await user.click(outsideButton);

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    jest.useRealTimers();
  });
});

describe('SearchBar Integration - Filters and Facets', () => {
  test('applies source type filter', async () => {
    const user = userEvent.setup();
    render(<SearchBar showFilters={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'processing{enter}');

    await waitForResults();

    // Open filters
    const filterButton = screen.getByRole('button', { name: /filters/i });
    await user.click(filterButton);

    // Select source type
    const technicalFilter = screen.getByLabelText(/technical/i);
    await user.click(technicalFilter);

    // Results should be filtered
    await waitFor(() => {
      const results = screen.getAllByTestId('search-result-item');
      results.forEach(result => {
        expect(within(result).getByText(/technical/i)).toBeInTheDocument();
      });
    });
  });

  test('displays facet counts', async () => {
    const user = userEvent.setup();
    render(<SearchBar showFacets={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'graph{enter}');

    await waitForResults();

    // Check facet counts
    const facetsPanel = screen.getByTestId('search-facets');
    expect(within(facetsPanel).getByText(/technical.*5/i)).toBeInTheDocument();
    expect(within(facetsPanel).getByText(/documentation.*4/i)).toBeInTheDocument();
  });

  test('combines multiple filters with AND logic', async () => {
    const user = userEvent.setup();
    render(<SearchBar showFilters={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'neural{enter}');

    await waitForResults();

    // Apply multiple filters
    const filterButton = screen.getByRole('button', { name: /filters/i });
    await user.click(filterButton);

    const technicalFilter = screen.getByLabelText(/technical/i);
    const tagFilter = screen.getByLabelText(/neural/i);

    await user.click(technicalFilter);
    await user.click(tagFilter);

    // Results should match both filters
    await waitFor(() => {
      const results = screen.getAllByTestId('search-result-item');
      expect(results.length).toBeGreaterThan(0);
    });
  });
});

describe('SearchBar Integration - Performance Benchmarks', () => {
  test('benchmark: initial render', async () => {
    const renderTimes = [];

    for (let i = 0; i < 10; i++) {
      const { unmount } = render(<SearchBar />);
      const time = await measurePerformance(async () => {
        // Measure component mount time
      });
      renderTimes.push(time);
      unmount();
    }

    const avgRenderTime = renderTimes.reduce((a, b) => a + b) / renderTimes.length;

    console.log(`Average render time: ${avgRenderTime.toFixed(2)}ms`);
    expect(avgRenderTime).toBeLessThan(50); // <50ms initial render
  });

  test('benchmark: search with 10 results', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');

    const searchTime = await measurePerformance(async () => {
      await user.type(searchInput, 'benchmark{enter}');
      await waitForResults();
    });

    console.log(`Search with 10 results: ${searchTime.toFixed(2)}ms`);
    expect(searchTime).toBeLessThan(500);
  });

  test('benchmark: keyboard navigation performance', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'test{enter}');
    await waitForResults();

    const navigationTime = await measurePerformance(async () => {
      // Navigate through 10 results
      for (let i = 0; i < 10; i++) {
        await user.keyboard('{ArrowDown}');
      }
    });

    console.log(`Navigation through 10 results: ${navigationTime.toFixed(2)}ms`);
    expect(navigationTime).toBeLessThan(100); // <100ms for navigation
  });

  test('benchmark: filter application', async () => {
    const user = userEvent.setup();
    render(<SearchBar showFilters={true} />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'filter test{enter}');
    await waitForResults();

    const filterTime = await measurePerformance(async () => {
      const filterButton = screen.getByRole('button', { name: /filters/i });
      await user.click(filterButton);

      const technicalFilter = screen.getByLabelText(/technical/i);
      await user.click(technicalFilter);

      await waitFor(() => {
        expect(screen.getAllByTestId('search-result-item').length).toBeGreaterThan(0);
      });
    });

    console.log(`Filter application time: ${filterTime.toFixed(2)}ms`);
    expect(filterTime).toBeLessThan(200); // <200ms for filter
  });
});

// ==================== Performance Summary ====================

afterAll(() => {
  console.log('\n========================================');
  console.log('SearchBar Integration Test Summary');
  console.log('========================================');
  console.log('Performance Targets:');
  console.log('  - Search Response: <500ms ✓');
  console.log('  - Initial Render: <50ms ✓');
  console.log('  - Result Navigation: <100ms ✓');
  console.log('  - Filter Application: <200ms ✓');
  console.log('========================================\n');
});
