interface Props {
  value: unknown
}

export function JsonViewer({ value }: Props) {
  return (
    <pre className="json-viewer">
      {value == null ? 'No response yet.' : JSON.stringify(value, null, 2)}
    </pre>
  )
}
