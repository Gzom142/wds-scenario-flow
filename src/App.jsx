import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  useStore,
} from '@xyflow/react'
import Filter from './components/Filter.jsx'
import SidePanel from './components/SidePanel.jsx'
import StoryNavigator from './components/StoryNavigator.jsx'
import StoryNode from './components/StoryNode.jsx'
import { availableCharacters, initialEdges, initialNodes, troupes } from './data/storyData.js'

const nodeTypes = { story: StoryNode }
const emptyFilter = { troupeId: '', characterId: '' }

function FlowCanvas({ nodes, edges, selectedNodeId, focusRequest, onSelect }) {
  const { fitView, getNodesBounds } = useReactFlow()
  const nodesInitialized = useNodesInitialized()
  const viewportWidth = useStore((state) => state.width)
  const flowNodes = useMemo(() => nodes.map((node) => ({
    ...node,
    selected: node.id === selectedNodeId,
  })), [nodes, selectedNodeId])
  const horizontalBounds = useMemo(() => (
    nodesInitialized && flowNodes.length ? getNodesBounds(flowNodes) : null
  ), [flowNodes, getNodesBounds, nodesInitialized])
  const minZoom = useMemo(() => {
    if (!horizontalBounds?.width || !viewportWidth) return 0.1
    const horizontalPadding = viewportWidth <= 800 ? 16 : 32
    return Math.max(0.1, Math.min(1, (viewportWidth - horizontalPadding * 2) / horizontalBounds.width))
  }, [horizontalBounds, viewportWidth])
  const translateExtent = useMemo(() => horizontalBounds ? [
    [horizontalBounds.x, -Infinity],
    [horizontalBounds.x + horizontalBounds.width, Infinity],
  ] : undefined, [horizontalBounds])

  useEffect(() => {
    const frame = requestAnimationFrame(() => fitView({ padding: 0.22, duration: 260, maxZoom: 1 }))
    return () => cancelAnimationFrame(frame)
  }, [nodes, fitView, minZoom])

  useEffect(() => {
    if (!focusRequest) return undefined
    const frame = requestAnimationFrame(() => fitView({
      nodes: [{ id: focusRequest.nodeId }],
      padding: 0.8,
      duration: 480,
      maxZoom: 1.25,
    }))
    return () => cancelAnimationFrame(frame)
  }, [focusRequest, fitView])

  return <ReactFlow
    nodes={flowNodes}
    edges={edges}
    nodeTypes={nodeTypes}
    onNodeClick={(_, node) => onSelect(node)}
    fitView
    fitViewOptions={{ padding: 0.22, maxZoom: 1 }}
    minZoom={minZoom}
    translateExtent={translateExtent}
    nodesDraggable={false}
    nodesConnectable={false}
    elementsSelectable
  >
    <Background gap={24} size={1.3} color="#bce6fa" />
    <Controls showInteractive={false} />
    <MiniMap
      pannable
      zoomable
      style={{ width: 40, height: 180 }}
      nodeColor={(node) => node.data?.troupe?.color ?? '#817a91'}
    />
  </ReactFlow>
}

export default function App() {
  const [draft, setDraft] = useState(emptyFilter)
  const [filter, setFilter] = useState(emptyFilter)
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  const [focusRequest, setFocusRequest] = useState(null)

  const { nodes, edges } = useMemo(() => {
    const matches = (node) => (
      (!filter.troupeId || node.data.troupeIds.some((id) => String(id) === filter.troupeId)) &&
      (!filter.characterId || node.data.characterIds.some((id) => String(id) === filter.characterId))
    )
    const nextNodes = initialNodes.filter(matches)
    const ids = new Set(nextNodes.map((node) => node.id))
    const nextEdges = initialEdges.filter((edge) => (
      ids.has(edge.source) &&
      ids.has(edge.target) &&
      (!filter.troupeId || edge.data.troupeIds.some((id) => String(id) === filter.troupeId))
    ))
    return { nodes: nextNodes, edges: nextEdges }
  }, [filter, initialNodes, initialEdges])

  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null
  const selectNode = useCallback((node) => setSelectedNodeId(node.id), [])
  const navigateToNode = useCallback((nodeId) => {
    setSelectedNodeId(nodeId)
    setFocusRequest((current) => nodeId ? {
      nodeId,
      sequence: (current?.sequence ?? 0) + 1,
    } : null)
  }, [])
  const apply = () => { setFilter(draft); setSelectedNodeId(null); setFocusRequest(null) }
  const reset = () => { setDraft(emptyFilter); setFilter(emptyFilter); setSelectedNodeId(null); setFocusRequest(null) }

  return <main className="app-shell">
    <p className="data-notice" role="status">現時点で各データは未入力の部分があります</p>
    <header className="app-header">
      <div><p className="site-kicker">WORLD DAI STAR</p><h1>ストーリーライン</h1></div>
      <p className="fan-notice">
        <strong>非公式ファンメイド（二次創作）</strong>
        <span>公式・関係各社とは関係ありません。劇団ごとの物語とイベントをたどる個人用ビューアです。</span>
        <a href="https://world-dai-star.com/news/1947" target="_blank" rel="noreferrer">二次創作ガイドライン</a>
      </p>
    </header>
    <Filter draft={draft} onChange={setDraft} onApply={apply} onReset={reset} troupes={troupes} characters={availableCharacters} />
    <ReactFlowProvider>
      <StoryNavigator nodes={nodes} selectedNodeId={selectedNodeId} onSelect={navigateToNode} />
      <section className="workspace" aria-label="ストーリーライン">
        <div className="flow-area"><FlowCanvas nodes={nodes} edges={edges} selectedNodeId={selectedNodeId} focusRequest={focusRequest} onSelect={selectNode} /></div>
        <SidePanel node={selectedNode} onClose={() => setSelectedNodeId(null)} />
      </section>
    </ReactFlowProvider>
  </main>
}
