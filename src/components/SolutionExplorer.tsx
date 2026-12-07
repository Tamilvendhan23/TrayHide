import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderOpen, Image as ImageIcon, Search } from 'lucide-react';
import { SOLUTION_FILES, type SolutionFileEntry } from '../data/solutionFiles';

interface SolutionExplorerProps {
  selectedFileId: string;
  onSelectFile: (id: string) => void;
  onDownloadZip?: () => void;
}

const FOLDER_ORDER = [
  'Root',
  'src/TrayHide',
  'src/TrayHide/Assets',
  'src/TrayHide/Core',
  'src/TrayHide/Hooks',
  'src/TrayHide/Native',
  'src/TrayHide/Models',
  'src/TrayHide/Properties',
  'tests/TrayHide.Tests',
];

const CSHARP_KEYWORDS = new Set([
  'using',
  'namespace',
  'public',
  'private',
  'internal',
  'protected',
  'static',
  'readonly',
  'sealed',
  'class',
  'struct',
  'record',
  'void',
  'bool',
  'int',
  'uint',
  'long',
  'short',
  'string',
  'var',
  'const',
  'extern',
  'return',
  'if',
  'else',
  'foreach',
  'in',
  'new',
  'try',
  'catch',
  'finally',
  'throw',
  'ref',
  'out',
  'true',
  'false',
  'null',
  'override',
  'event',
  'delegate',
  'nint',
]);

function renderHighlightedLine(line: string, language: SolutionFileEntry['language']) {
  if (!line) return ' ';

  const trimmed = line.trimStart();
  if (
    (language === 'csharp' && trimmed.startsWith('//')) ||
    (language === 'powershell' && trimmed.startsWith('#')) ||
    (language === 'xml' && trimmed.startsWith('<!--'))
  ) {
    return <span className="text-slate-400">{line}</span>;
  }

  if (language !== 'csharp') {
    return line;
  }

  // Split safely into strings, comments, identifiers, and punctuation without HTML injection
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';
  const tokens = codePart.split(/("(?:[^"\\]|\\.)*"|\b[A-Za-z_][A-Za-z0-9_]*\b)/g);

  return (
    <>
      {tokens.map((token, idx) => {
        if (!token) return null;
        if (token.startsWith('"') && token.endsWith('"')) {
          return (
            <span key={idx} className="text-emerald-300">
              {token}
            </span>
          );
        }
        if (CSHARP_KEYWORDS.has(token)) {
          return (
            <span key={idx} className="text-sky-300">
              {token}
            </span>
          );
        }
        return <span key={idx}>{token}</span>;
      })}
      {commentPart && <span className="text-slate-400">{commentPart}</span>}
    </>
  );
}

function formatBytes(content: string): string {
  const bytes = new TextEncoder().encode(content).length;
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function SolutionExplorer({
  selectedFileId,
  onSelectFile,
}: SolutionExplorerProps) {
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return SOLUTION_FILES;
    return SOLUTION_FILES.filter(
      (f) =>
        f.path.toLowerCase().includes(trimmed) ||
        f.summary.toLowerCase().includes(trimmed)
    );
  }, [query]);

  const groupedFolders = useMemo(() => {
    const map = new Map<string, SolutionFileEntry[]>();
    for (const file of filteredFiles) {
      const list = map.get(file.folder) ?? [];
      list.push(file);
      map.set(file.folder, list);
    }
    return FOLDER_ORDER.filter((folder) => map.has(folder)).map((folder) => ({
      folder,
      files: map.get(folder)!,
    }));
  }, [filteredFiles]);

  const activeFile =
    SOLUTION_FILES.find((f) => f.id === selectedFileId) ?? SOLUTION_FILES[0];

  const lines = useMemo(
    () => activeFile.content.replace(/\r\n/g, '\n').split('\n'),
    [activeFile]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard may be restricted in some headless frames
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-112px)] min-h-[600px]">
      {/* Left Pane: Visual Studio Solution File Tree */}
      <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col bg-slate-50/50 min-h-0">
        <div className="p-3.5 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold text-slate-900">TrayHide.sln</h2>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              {SOLUTION_FILES.length} files
            </span>
          </div>
          <label className="relative block">
            <span className="sr-only">Filter solution files</span>
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter files..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white"
            />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {groupedFolders.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-slate-500">
              No files match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            groupedFolders.map(({ folder, files }) => (
              <div key={folder}>
                <div className="px-2 py-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate font-mono">{folder}</span>
                </div>
                <div className="mt-0.5 space-y-0.5">
                  {files.map((file) => {
                    const isSelected = file.id === activeFile.id;
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => onSelectFile(file.id)}
                        className={`w-full px-2.5 py-1.5 rounded-md text-left text-xs flex items-center gap-2 transition-colors ${
                          isSelected
                            ? 'bg-blue-600 text-white font-medium'
                            : 'text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        {file.language === 'image' ? (
                          <ImageIcon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          />
                        ) : (
                          <FileCode2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          />
                        )}
                        <span className="truncate font-mono">{file.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Right Pane: Code or Image Asset Viewer */}
      <div className="lg:col-span-8 xl:col-span-9 flex flex-col min-w-0 min-h-0 bg-white">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 font-mono truncate">
              {activeFile.path}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">{activeFile.summary}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeFile.language === 'image' && activeFile.imageUrl ? (
              <>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  256 × 256 · PNG RGBA
                </span>
                <a
                  href={activeFile.imageUrl}
                  download={activeFile.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </a>
              </>
            ) : (
              <>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {lines.length} lines · {formatBytes(activeFile.content)}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedId === activeFile.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy File</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {activeFile.language === 'image' && activeFile.imageUrl ? (
          <div className="flex-1 overflow-auto bg-slate-50 p-8 flex flex-col items-center justify-center gap-8">
            <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center gap-4">
              <img
                src={activeFile.imageUrl}
                alt="TrayHide eye logo PNG icon"
                referrerPolicy="no-referrer"
                className="w-36 h-36 object-contain"
              />
              <div className="text-xs text-slate-600 font-mono tabular-nums">
                trayhide-eye.png · 256×256 transparent PNG
              </div>
            </div>

            <div className="flex items-end gap-8">
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                  <img
                    src={activeFile.imageUrl}
                    alt="32px tray preview"
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 object-contain"
                  />
                </div>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">32px</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                  <img
                    src={activeFile.imageUrl}
                    alt="16px tray preview"
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain"
                  />
                </div>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">16px tray</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center">
                  <img
                    src={activeFile.imageUrl}
                    alt="16px dark taskbar tray preview"
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain"
                  />
                </div>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">Dark tray</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto bg-slate-950 text-slate-100 p-4 font-mono text-[12.5px] leading-6">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.03]">
                    <td className="select-none pr-4 text-right text-slate-500 tabular-nums align-top w-10">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre text-slate-100 pr-4">
                      {renderHighlightedLine(line, activeFile.language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
