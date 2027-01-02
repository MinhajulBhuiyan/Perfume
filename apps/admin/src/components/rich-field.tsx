"use client";

import { useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { cleanRich, safeLink } from "@perfume/shared/rich";
import { uploadPhoto } from "@/lib/upload";

type Props = {
  id: string;
  label: string;
  value: string; // a document as text, see rich.ts; empty for no text
  error?: string;
  disabled: boolean; // while another photo is uploading
  onChange: (value: string) => void;
  onBusy: (busy: boolean) => void;
};

// Only what rich.ts can keep.
const extensions = [
  StarterKit.configure({
    blockquote: false, code: false, codeBlock: false, horizontalRule: false, strike: false, underline: false,
    heading: { levels: [3] },
    link: { openOnClick: false, autolink: false, isAllowedUri: (url) => !!safeLink(url) },
  }),
  Image,
];

/** Pasted text: pictures of other websites and code are left out, and every heading becomes our one kind. */
function cleanPaste(html: string) {
  const page = new DOMParser().parseFromString(html, "text/html");
  page.querySelectorAll("img, picture, svg, script, style, iframe, object, embed, form, template, noscript").forEach((e) => e.remove());
  return page.body.innerHTML.replace(/<(\/?)h[1-6](?=[\s>])/gi, "<$1h3");
}

/** A text with simple formatting and pictures. */
export function RichField({ id, label, value, error, disabled, onChange, onBusy }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState("");
  const [uploading, setUploading] = useState(false);
  const editor = useEditor({
    extensions,
    content: value ? JSON.parse(value) : "",
    immediatelyRender: false,
    shouldRerenderOnTransaction: true, // the buttons show what is on where the cursor is
    editorProps: {
      attributes: { id, role: "textbox", "aria-multiline": "true", "aria-labelledby": `${id}-label`, class: "rich field min-h-28 py-2" },
      transformPastedHTML: cleanPaste,
    },
    onUpdate: ({ editor }) => {
      const doc = cleanRich(editor.getJSON());
      onChange(doc ? JSON.stringify(doc) : "");
    },
  });

  const link = () => {
    if (!editor) return;
    if (editor.isActive("link")) return void editor.chain().focus().extendMarkRange("link").unsetLink().run();
    const typed = window.prompt("Link to which address?", "https://");
    if (!typed) return;
    const href = safeLink(typed);
    if (!href) return setProblem("Enter a full link that starts with https://.");
    setProblem("");
    if (editor.state.selection.empty) editor.chain().focus().insertContent([{ type: "text", text: typed.trim(), marks: [{ type: "link", attrs: { href } }] }]).run();
    else editor.chain().focus().setLink({ href }).run();
  };
  const upload = async (picture: File) => {
    setUploading(true);
    onBusy(true);
    setProblem("");
    const result = await uploadPhoto(picture);
    if ("link" in result) editor?.chain().focus().setImage({ src: result.link }).run();
    else setProblem(result.error);
    setUploading(false);
    onBusy(false);
  };

  const run = () => editor!.chain().focus();
  const tools: [name: string, on: boolean, act: () => void][] = [
    ["Bold", !!editor?.isActive("bold"), () => run().toggleBold().run()],
    ["Italic", !!editor?.isActive("italic"), () => run().toggleItalic().run()],
    ["Heading", !!editor?.isActive("heading"), () => run().toggleHeading({ level: 3 }).run()],
    ["List", !!editor?.isActive("bulletList"), () => run().toggleBulletList().run()],
    ["Numbers", !!editor?.isActive("orderedList"), () => run().toggleOrderedList().run()],
    ["Link", !!editor?.isActive("link"), link],
  ];
  const message = problem || error;

  return (
    <div>
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <div role="group" aria-label={`Format ${label.toLowerCase()}`} className="mt-1 mb-1 flex flex-wrap gap-1">
        {tools.map(([name, on, act]) => (
          <button key={name} type="button" disabled={!editor} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={act} className={`min-h-9 rounded-lg border border-line px-3 text-sm ${on ? "bg-blush" : "hover:bg-cream"}`}>
            {name}
          </button>
        ))}
        <button type="button" disabled={!editor || disabled || uploading} onClick={() => file.current?.click()} className="min-h-9 rounded-lg border border-line px-3 text-sm hover:bg-cream">
          {uploading ? "Uploading…" : "Picture"}
        </button>
        <input
          ref={file}
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp"
          aria-label={`Picture for ${label.toLowerCase()}`}
          onChange={(e) => {
            const picture = e.target.files?.[0];
            if (picture) upload(picture);
            e.target.value = "";
          }}
        />
      </div>
      <EditorContent editor={editor} />
      {message && <span className="mt-1 block text-sm text-danger">{message}</span>}
    </div>
  );
}
