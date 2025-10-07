/**
 * PathwayVisualization Component
 * D3.js-based visualization of active neural pathways
 */

import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { PathwayData, NeuralEntity } from '../../types/neural';
import styles from './PathwayVisualization.module.css';

interface PathwayVisualizationProps {
  pathways: PathwayData[];
  entities: NeuralEntity[];
  width?: number;
  height?: number;
  onPathwayClick?: (pathway: PathwayData) => void;
  onNodeClick?: (entity: NeuralEntity) => void;
  className?: string;
}

interface PathwayNode {
  id: string;
  entity: NeuralEntity;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

interface PathwayLink {
  source: string | PathwayNode;
  target: string | PathwayNode;
  pathway: PathwayData;
  strength: number;
}

export const PathwayVisualization: React.FC<PathwayVisualizationProps> = ({
  pathways,
  entities,
  width = 600,
  height = 400,
  onPathwayClick,
  onNodeClick,
  className
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedPathway, setSelectedPathway] = useState<PathwayData | null>(null);
  const [hoveredNode, setHoveredNode] = useState<PathwayNode | null>(null);

  useEffect(() => {
    if (!svgRef.current || pathways.length === 0) return;

    // Clear previous visualization
    d3.select(svgRef.current).selectAll('*').remove();

    // Create nodes from entities in pathways
    const nodeMap = new Map<string, PathwayNode>();
    pathways.forEach(pathway => {
      pathway.conceptIds.forEach(conceptId => {
        const entity = entities.find(e => e.id === conceptId);
        if (entity && !nodeMap.has(conceptId)) {
          nodeMap.set(conceptId, {
            id: conceptId,
            entity
          });
        }
      });
    });

    const nodes: PathwayNode[] = Array.from(nodeMap.values());

    // Create links from pathways
    const links: PathwayLink[] = [];
    pathways.forEach(pathway => {
      for (let i = 0; i < pathway.conceptIds.length - 1; i++) {
        const source = pathway.conceptIds[i];
        const target = pathway.conceptIds[i + 1];

        if (nodeMap.has(source) && nodeMap.has(target)) {
          links.push({
            source,
            target,
            pathway,
            strength: pathway.strength
          });
        }
      }
    });

    // Set up SVG
    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height)
      .attr('viewBox', `0 0 ${width} ${height}`);

    // Add background
    svg.append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', '#0a0a15')
      .attr('opacity', 0.9);

    // Create force simulation
    const simulation = d3.forceSimulation<PathwayNode>(nodes)
      .force('link', d3.forceLink<PathwayNode, PathwayLink>(links)
        .id(d => d.id)
        .distance(80)
        .strength(d => d.strength))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    // Create container groups
    const g = svg.append('g');

    // Add zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom as any);

    // Create gradient definitions for pathways
    const defs = svg.append('defs');
    pathways.forEach((pathway, i) => {
      const gradient = defs.append('linearGradient')
        .attr('id', `pathway-gradient-${i}`)
        .attr('gradientUnits', 'userSpaceOnUse');

      gradient.append('stop')
        .attr('offset', '0%')
        .attr('stop-color', '#7b3ff2')
        .attr('stop-opacity', pathway.strength);

      gradient.append('stop')
        .attr('offset', '100%')
        .attr('stop-color', '#00d4ff')
        .attr('stop-opacity', pathway.strength * 0.5);
    });

    // Draw links (pathways)
    const link = g.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', (d, i) => `url(#pathway-gradient-${Math.floor(i / 2)})`)
      .attr('stroke-width', d => Math.max(2, d.strength * 6))
      .attr('stroke-opacity', d => d.strength * 0.8)
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        onPathwayClick?.(d.pathway);
        setSelectedPathway(d.pathway);
      })
      .on('mouseenter', function(event, d) {
        d3.select(this)
          .attr('stroke-width', d => Math.max(4, d.strength * 8))
          .attr('stroke-opacity', 1);
      })
      .on('mouseleave', function(event, d) {
        d3.select(this)
          .attr('stroke-width', d => Math.max(2, d.strength * 6))
          .attr('stroke-opacity', d => d.strength * 0.8);
      });

    // Draw nodes (entities)
    const node = g.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .style('cursor', 'pointer')
      .call(d3.drag<SVGGElement, PathwayNode>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended) as any);

    // Node circles
    node.append('circle')
      .attr('r', d => {
        // Size based on number of connections
        const connections = links.filter(l =>
          (l.source as PathwayNode).id === d.id ||
          (l.target as PathwayNode).id === d.id
        ).length;
        return Math.max(15, Math.min(30, 15 + connections * 3));
      })
      .attr('fill', d => getEntityColor(d.entity.type))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2)
      .attr('stroke-opacity', 0.6);

    // Node labels
    node.append('text')
      .text(d => d.entity.text.length > 20
        ? d.entity.text.substring(0, 20) + '...'
        : d.entity.text)
      .attr('x', 0)
      .attr('y', -25)
      .attr('text-anchor', 'middle')
      .attr('fill', '#ffffff')
      .attr('font-size', '11px')
      .attr('font-weight', '500')
      .style('pointer-events', 'none')
      .style('text-shadow', '0 0 4px rgba(0, 0, 0, 0.8)');

    // Node interaction
    node
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick?.(d.entity);
      })
      .on('mouseenter', (event, d) => {
        setHoveredNode(d);
        d3.select(event.currentTarget)
          .select('circle')
          .transition()
          .duration(200)
          .attr('stroke-width', 3)
          .attr('stroke-opacity', 1);
      })
      .on('mouseleave', (event, d) => {
        setHoveredNode(null);
        d3.select(event.currentTarget)
          .select('circle')
          .transition()
          .duration(200)
          .attr('stroke-width', 2)
          .attr('stroke-opacity', 0.6);
      });

    // Update positions on simulation tick
    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as PathwayNode).x || 0)
        .attr('y1', d => (d.source as PathwayNode).y || 0)
        .attr('x2', d => (d.target as PathwayNode).x || 0)
        .attr('y2', d => (d.target as PathwayNode).y || 0);

      node
        .attr('transform', d => `translate(${d.x || 0},${d.y || 0})`);
    });

    // Drag functions
    function dragstarted(event: any, d: PathwayNode) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event: any, d: PathwayNode) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event: any, d: PathwayNode) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    // Cleanup
    return () => {
      simulation.stop();
    };
  }, [pathways, entities, width, height, onPathwayClick, onNodeClick]);

  const getEntityColor = (type: NeuralEntity['type']): string => {
    const colors: Record<NeuralEntity['type'], string> = {
      PERSON: '#00d4ff',
      LOCATION: '#00ff88',
      ORGANIZATION: '#ffb800',
      CONCEPT: '#7b3ff2',
      DATE: '#ff3366',
      EVENT: '#ff8800',
      TERM: '#00ffff'
    };
    return colors[type] || '#7b3ff2';
  };

  if (pathways.length === 0) {
    return (
      <div className={`${styles.container} ${className}`}>
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>🧠</div>
          <div className={styles.emptyText}>No neural pathways detected</div>
          <div className={styles.emptyHint}>
            Pathways strengthen as you read and interact with content
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.container} ${className}`}>
      {/* Header */}
      <div className={styles.header}>
        <h3>Neural Pathways</h3>
        <div className={styles.stats}>
          <span className={styles.stat}>
            {pathways.length} {pathways.length === 1 ? 'pathway' : 'pathways'}
          </span>
          <span className={styles.stat}>
            {entities.length} {entities.length === 1 ? 'concept' : 'concepts'}
          </span>
        </div>
      </div>

      {/* Visualization */}
      <svg ref={svgRef} className={styles.svg} />

      {/* Hover tooltip */}
      {hoveredNode && (
        <div className={styles.tooltip}>
          <div className={styles.tooltipType}>{hoveredNode.entity.type}</div>
          <div className={styles.tooltipText}>{hoveredNode.entity.text}</div>
          <div className={styles.tooltipConfidence}>
            {Math.round(hoveredNode.entity.confidence * 100)}% confidence
          </div>
        </div>
      )}

      {/* Selected pathway info */}
      {selectedPathway && (
        <div className={styles.pathwayInfo}>
          <div className={styles.pathwayHeader}>
            <h4>Pathway Details</h4>
            <button
              className={styles.closeButton}
              onClick={() => setSelectedPathway(null)}
            >
              ×
            </button>
          </div>
          <div className={styles.pathwayStats}>
            <div className={styles.pathwayStat}>
              <span className={styles.pathwayLabel}>Strength:</span>
              <span className={styles.pathwayValue}>
                {Math.round(selectedPathway.strength * 100)}%
              </span>
            </div>
            <div className={styles.pathwayStat}>
              <span className={styles.pathwayLabel}>Access Count:</span>
              <span className={styles.pathwayValue}>
                {selectedPathway.accessCount}
              </span>
            </div>
            <div className={styles.pathwayStat}>
              <span className={styles.pathwayLabel}>Decay Rate:</span>
              <span className={styles.pathwayValue}>
                {(selectedPathway.decayRate * 100).toFixed(2)}%/day
              </span>
            </div>
          </div>
          {selectedPathway.reinforcements.length > 0 && (
            <div className={styles.reinforcements}>
              <h5>Recent Activity</h5>
              {selectedPathway.reinforcements.slice(-3).reverse().map((r, i) => (
                <div key={i} className={styles.reinforcement}>
                  <span className={styles.reinforcementType}>{r.type}</span>
                  <span className={styles.reinforcementTime}>
                    {new Date(r.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className={styles.legend}>
        <div className={styles.legendTitle}>Entity Types</div>
        <div className={styles.legendItems}>
          {(['PERSON', 'LOCATION', 'ORGANIZATION', 'CONCEPT'] as const).map(type => (
            <div key={type} className={styles.legendItem}>
              <div
                className={styles.legendColor}
                style={{ backgroundColor: getEntityColor(type) }}
              />
              <span className={styles.legendLabel}>{type}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PathwayVisualization;