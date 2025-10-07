/**
 * SearchBar Hybrid Search Tests
 *
 * Tests for hybrid search combining:
 * - Fuse.js (keyword/fuzzy search)
 * - Qdrant (vector/semantic search)
 * - Result merging and deduplication
 * - Score normalization and ranking
 */

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rest } from 'msw';
import { setupServer } from 'msw/node';
import SearchBar from '../../src/components/SearchBar';

// ==================== Mock Search Results ====================

const fusejsResults = [
  {
    item: {
      id: 'doc_1',
      title: 'Neural Processing Architecture',
      content: 'Comprehensive guide to neural processing...',
      source_type: 'technical'
    },
    score: 0.15, // Fuse.js scores (lower is better, 0-1)
    matches: [
      { indices: [[0, 6]], value: 'Neural', key: 'title' }
    ]
  },
  {
    item: {
      id: 'doc_3',
      title: 'Processing Pipelines',
      content: 'Building efficient processing pipelines...',
      source_type: 'tutorial'
    },
    score: 0.25,
    matches: [
      { indices: [[0, 10]], value: 'Processing', key: 'title' }
    ]
  }
];

const qdrantResults = [
  {
    id: 'doc_1',
    score: 0.95, // Qdrant scores (higher is better, 0-1)
    payload: {
      id: 'doc_1',
      title: 'Neural Processing Architecture',
      content: 'Comprehensive guide to neural processing...',
      source_type: 'technical'
    },
    vector: [0.1, 0.2, 0.3] // Simplified embedding
  },
  {
    id: 'doc_2',
    score: 0.88,
    payload: {
      id: 'doc_2',
      title: 'Knowledge Graph Neural Networks',
      content: 'Using neural networks for knowledge graphs...',
      source_type: 'documentation'
    },
    vector: [0.2, 0.3, 0.4]
  }
];

const server = setupServer(
  rest.post('/api/search/fuse', (req, res, ctx) => {
    return res(ctx.status(200), ctx.json({
      results: fusejsResults,
      execution_time: 45
    }));
  }),

  rest.post('/api/search/qdrant', (req, res, ctx) => {
    return res(ctx.status(200), ctx.json({
      results: qdrantResults,
      execution_time: 120
    }));
  }),

  rest.post('/api/search/hybrid', (req, res, ctx) => {
    return res(ctx.status(200), ctx.json({
      query: req.body.query,
      results: [
        {
          id: 'doc_1',
          score: 0.95,
          content: fusejsResults[0].item,
          source: 'hybrid', // Both sources found this
          fuse_score: 0.15,
          qdrant_score: 0.95,
          combined_score: 0.90
        },
        {
          id: 'doc_2',
          score: 0.88,
          content: qdrantResults[1].payload,
          source: 'vector', // Only Qdrant
          qdrant_score: 0.88,
          combined_score: 0.88
        },
        {
          id: 'doc_3',
          score: 0.75,
          content: fusejsResults[1].item,
          source: 'keyword', // Only Fuse.js
          fuse_score: 0.25,
          combined_score: 0.75
        }
      ],
      execution_time: 165,
      metadata: {
        fuse_results: 2,
        qdrant_results: 2,
        merged_results: 3,
        duplicates_removed: 1
      }
    }));
  })
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// ==================== Tests ====================

describe('SearchBar Hybrid Search - Basic Functionality', () => {
  test('combines Fuse.js and Qdrant results', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'neural processing{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');

    // Should have results from both sources
    expect(results.length).toBe(3);

    // Check for hybrid result
    const hybridResult = results.find(r =>
      within(r).queryByText(/source: hybrid/i)
    );
    expect(hybridResult).toBeInTheDocument();
  });

  test('displays source badges correctly', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" showSourceBadges={true} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'knowledge{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    // Check for different source badges
    expect(screen.getByText(/hybrid/i)).toBeInTheDocument();
    expect(screen.getByText(/vector/i)).toBeInTheDocument();
    expect(screen.getByText(/keyword/i)).toBeInTheDocument();
  });

  test('shows individual scores from each source', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" showDetailedScores={true} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'graph{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const hybridResult = screen.getAllByTestId('search-result-item')[0];

    // Expand scores
    const scoresButton = within(hybridResult).getByLabelText(/show scores/i);
    await user.click(scoresButton);

    // Check for both scores
    expect(within(hybridResult).getByText(/fuse\.js score/i)).toBeInTheDocument();
    expect(within(hybridResult).getByText(/qdrant score/i)).toBeInTheDocument();
  });

  test('merges and deduplicates results', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'processing{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');
    const resultIds = results.map(r => r.getAttribute('data-id'));

    // No duplicates
    const uniqueIds = new Set(resultIds);
    expect(uniqueIds.size).toBe(resultIds.length);

    // Check metadata
    const metadata = screen.getByTestId('search-metadata');
    expect(within(metadata).getByText(/duplicates removed: 1/i)).toBeInTheDocument();
  });
});

describe('SearchBar Hybrid Search - Score Normalization', () => {
  test('normalizes Fuse.js scores (lower is better)', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" showDetailedScores={true} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'fuse{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');

    // Fuse.js scores should be inverted (1 - score) for display
    results.forEach(result => {
      const fuseScoreElement = within(result).queryByTestId('fuse-score');
      if (fuseScoreElement) {
        const score = parseFloat(fuseScoreElement.getAttribute('data-score'));
        expect(score).toBeGreaterThan(0);
        expect(score).toBeLessThanOrEqual(1);
      }
    });
  });

  test('normalizes Qdrant scores (higher is better)', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" showDetailedScores={true} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'vector{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');

    // Qdrant scores should be preserved (already 0-1 scale)
    results.forEach(result => {
      const qdrantScoreElement = within(result).queryByTestId('qdrant-score');
      if (qdrantScoreElement) {
        const score = parseFloat(qdrantScoreElement.getAttribute('data-score'));
        expect(score).toBeGreaterThan(0);
        expect(score).toBeLessThanOrEqual(1);
      }
    });
  });

  test('calculates weighted combined score', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" fuseWeight={0.3} qdrantWeight={0.7} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'weighted{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const hybridResult = screen.getAllByTestId('search-result-item')[0];
    const combinedScore = within(hybridResult).getByTestId('combined-score');

    const score = parseFloat(combinedScore.getAttribute('data-score'));

    // Combined score should be weighted average
    // (fuse_normalized * 0.3) + (qdrant * 0.7)
    expect(score).toBeGreaterThan(0.7); // Biased toward Qdrant
    expect(score).toBeLessThanOrEqual(1);
  });
});

describe('SearchBar Hybrid Search - Ranking Strategies', () => {
  test('ranks by combined score (default)', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" rankBy="combined" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'rank{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');
    const scores = results.map(r =>
      parseFloat(within(r).getByTestId('combined-score').getAttribute('data-score'))
    );

    // Descending order
    for (let i = 0; i < scores.length - 1; i++) {
      expect(scores[i]).toBeGreaterThanOrEqual(scores[i + 1]);
    }
  });

  test('ranks by vector similarity only', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" rankBy="vector" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'semantic{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');

    // Vector results should be first
    const firstResult = results[0];
    const source = within(firstResult).getByTestId('source-badge').textContent;

    expect(source).toMatch(/vector|hybrid/i);
  });

  test('ranks by keyword relevance only', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" rankBy="keyword" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'fuzzy{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');

    // Keyword results should be prioritized
    const firstResult = results[0];
    const source = within(firstResult).getByTestId('source-badge').textContent;

    expect(source).toMatch(/keyword|hybrid/i);
  });

  test('applies boosting to specific sources', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" boostVector={2.0} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'boost{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('search-results')).toBeInTheDocument();
    });

    const results = screen.getAllByTestId('search-result-item');

    // Vector results should be boosted (appear first)
    const vectorResults = results.filter(r => {
      const source = within(r).getByTestId('source-badge').textContent;
      return source.match(/vector|hybrid/i);
    });

    // Most vector results should be in top half
    const topHalf = results.slice(0, Math.ceil(results.length / 2));
    const vectorInTopHalf = topHalf.filter(r => {
      const source = within(r).getByTestId('source-badge').textContent;
      return source.match(/vector|hybrid/i);
    });

    expect(vectorInTopHalf.length).toBeGreaterThan(vectorResults.length / 2);
  });
});

describe('SearchBar Hybrid Search - Performance Optimization', () => {
  test('caches Fuse.js index for repeated searches', async () => {
    const fuseSpy = jest.fn();

    server.use(
      rest.post('/api/search/fuse', (req, res, ctx) => {
        fuseSpy();
        return res(ctx.status(200), ctx.json({ results: fusejsResults }));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" cacheFuseIndex={true} />);

    const input = screen.getByRole('searchbox');

    // First search
    await user.type(input, 'cache{enter}');
    await waitFor(() => screen.getByTestId('search-results'));

    // Second search (should use cache)
    await user.clear(input);
    await user.type(input, 'cache again{enter}');
    await waitFor(() => screen.getByTestId('search-results'));

    // Fuse API should only be called once (cached)
    expect(fuseSpy).toHaveBeenCalledTimes(1);
  });

  test('parallelizes Fuse.js and Qdrant queries', async () => {
    const timestamps = {
      fuseStart: null,
      fuseEnd: null,
      qdrantStart: null,
      qdrantEnd: null
    };

    server.use(
      rest.post('/api/search/fuse', async (req, res, ctx) => {
        timestamps.fuseStart = Date.now();
        await new Promise(resolve => setTimeout(resolve, 100));
        timestamps.fuseEnd = Date.now();
        return res(ctx.status(200), ctx.json({ results: fusejsResults }));
      }),

      rest.post('/api/search/qdrant', async (req, res, ctx) => {
        timestamps.qdrantStart = Date.now();
        await new Promise(resolve => setTimeout(resolve, 100));
        timestamps.qdrantEnd = Date.now();
        return res(ctx.status(200), ctx.json({ results: qdrantResults }));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" parallelQueries={true} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'parallel{enter}');

    await waitFor(() => screen.getByTestId('search-results'));

    // Queries should overlap (parallel execution)
    const overlap = Math.min(timestamps.fuseEnd, timestamps.qdrantEnd) -
                   Math.max(timestamps.fuseStart, timestamps.qdrantStart);

    expect(overlap).toBeGreaterThan(50); // Significant overlap indicates parallelization
  });

  test('limits result set to improve performance', async () => {
    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" maxResults={10} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'limit{enter}');

    await waitFor(() => screen.getByTestId('search-results'));

    const results = screen.getAllByTestId('search-result-item');
    expect(results.length).toBeLessThanOrEqual(10);
  });
});

describe('SearchBar Hybrid Search - Edge Cases', () => {
  test('handles Fuse.js-only results', async () => {
    server.use(
      rest.post('/api/search/qdrant', (req, res, ctx) => {
        return res(ctx.status(200), ctx.json({ results: [] }));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'keyword only{enter}');

    await waitFor(() => screen.getByTestId('search-results'));

    const results = screen.getAllByTestId('search-result-item');
    expect(results.length).toBeGreaterThan(0);

    // All should be keyword source
    results.forEach(result => {
      const source = within(result).getByTestId('source-badge').textContent;
      expect(source).toMatch(/keyword/i);
    });
  });

  test('handles Qdrant-only results', async () => {
    server.use(
      rest.post('/api/search/fuse', (req, res, ctx) => {
        return res(ctx.status(200), ctx.json({ results: [] }));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'vector only{enter}');

    await waitFor(() => screen.getByTestId('search-results'));

    const results = screen.getAllByTestId('search-result-item');
    expect(results.length).toBeGreaterThan(0);

    // All should be vector source
    results.forEach(result => {
      const source = within(result).getByTestId('source-badge').textContent;
      expect(source).toMatch(/vector/i);
    });
  });

  test('handles no results from both sources', async () => {
    server.use(
      rest.post('/api/search/fuse', (req, res, ctx) => {
        return res(ctx.status(200), ctx.json({ results: [] }));
      }),
      rest.post('/api/search/qdrant', (req, res, ctx) => {
        return res(ctx.status(200), ctx.json({ results: [] }));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'no results{enter}');

    await waitFor(() => {
      expect(screen.getByText(/no results found/i)).toBeInTheDocument();
    });
  });

  test('handles one source failing', async () => {
    server.use(
      rest.post('/api/search/qdrant', (req, res, ctx) => {
        return res(ctx.status(500));
      })
    );

    const user = userEvent.setup();
    render(<SearchBar searchMode="hybrid" fallbackToAvailable={true} />);

    const input = screen.getByRole('searchbox');
    await user.type(input, 'partial failure{enter}');

    await waitFor(() => screen.getByTestId('search-results'));

    // Should still show Fuse.js results
    const results = screen.getAllByTestId('search-result-item');
    expect(results.length).toBeGreaterThan(0);

    // Warning about partial results
    expect(screen.getByText(/some search sources unavailable/i)).toBeInTheDocument();
  });
});
