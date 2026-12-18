import { useEffect } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Redo2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const TOOLS = [
  {
    label: "Bold",
    icon: Bold,
    active: "bold",
    run: (e: Editor) => e.chain().focus().toggleBold().run(),
  },
  {
    label: "Italic",
    icon: Italic,
    active: "italic",
    run: (e: Editor) => e.chain().focus().toggleItalic().run(),
  },
  {
    label: "Heading 2",
    icon: Heading2,
    active: "heading",
    level: 2,
    run: (e: Editor) => e.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    label: "Heading 3",
    icon: Heading3,
    active: "heading",
    level: 3,
    run: (e: Editor) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    label: "Bulleted list",
    icon: List,
    active: "bulletList",
    run: (e: Editor) => e.chain().focus().toggleBulletList().run(),
  },
  {
    label: "Numbered list",
    icon: ListOrdered,
    active: "orderedList",
    run: (e: Editor) => e.chain().focus().toggleOrderedList().run(),
  },
  { label: "Link", icon: LinkIcon, active: "link", run: editLink },
  { label: "Undo", icon: Undo2, run: (e: Editor) => e.chain().focus().undo().run() },
  { label: "Redo", icon: Redo2, run: (e: Editor) => e.chain().focus().redo().run() },
];

function editLink(editor: Editor) {
  const current = (editor.getAttributes("link")["href"] as string | undefined) ?? "";
  const url = window.prompt("Link address (leave empty to remove)", current);
  if (url === null) return;
  const chain = editor.chain().focus().extendMarkRange("link");
  if (url.trim()) chain.setLink({ href: url.trim() }).run();
  else chain.unsetLink().run();
}

export function RichTextEditor({
  value,
  onChange,
}: {
  value: string;
  onChange(html: string): void;
}) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false }), Link.configure({ openOnClick: false })],
    content: value,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: "adm-editor-body",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Rich text",
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });

  // Load content that arrives after the editor was created.
  useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (value !== current) editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  return (
    <div className="adm-editor">
      <div className="adm-toolbar" role="toolbar" aria-label="Formatting">
        {TOOLS.map(({ label, icon: Icon, active, level, run }) => {
          const on = !!active && !!editor?.isActive(active, level ? { level } : {});
          return (
            <Button
              key={label}
              type="button"
              size="icon"
              variant={on ? "secondary" : "ghost"}
              title={label}
              aria-label={label}
              aria-pressed={active ? on : undefined}
              disabled={!editor}
              onClick={() => editor && run(editor)}
            >
              <Icon />
            </Button>
          );
        })}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
