import { useEffect, useState, useRef, useCallback } from "react";
import { useRoute, Link } from "wouter";
import { useGetNote, useUpdateNote, getGetNoteQueryKey, getListNotesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Loader2, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import { Skeleton } from "@/components/ui/skeleton";

export default function NoteDetail() {
  const [, params] = useRoute("/notes/:id");
  const id = params?.id || "";
  
  const queryClient = useQueryClient();
  const { data: note, isLoading, error } = useGetNote(id, { 
    query: { 
      enabled: !!id, 
      queryKey: getGetNoteQueryKey(id) 
    } 
  });
  
  const updateNote = useUpdateNote();
  
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "">("");
  
  const initializedForId = useRef<string | null>(null);
  const lastSaved = useRef({ title: "", content: "" });
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (note && initializedForId.current !== id) {
      initializedForId.current = id;
      setTitle(note.title);
      setContent(note.content);
      lastSaved.current = { title: note.title, content: note.content };
    }
  }, [note, id]);

  const mutateFnRef = useRef(updateNote.mutate);
  mutateFnRef.current = updateNote.mutate;

  const saveChanges = useCallback((newTitle: string, newContent: string) => {
    if (!id) return;
    
    setIsSaving(true);
    setSaveStatus("saving");
    
    mutateFnRef.current(
      { id, data: { title: newTitle, content: newContent } },
      {
        onSuccess: (updatedData) => {
          setIsSaving(false);
          setSaveStatus("saved");
          
          // Patch cache locally instead of full invalidation to avoid infinite loops
          queryClient.setQueryData(getGetNoteQueryKey(id), (old: any) => 
            old ? { ...old, ...updatedData } : old
          );
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
          
          setTimeout(() => setSaveStatus(""), 2000);
        },
        onError: () => {
          setIsSaving(false);
          setSaveStatus("");
        }
      }
    );
  }, [id, queryClient]);

  // Debounced auto-save
  useEffect(() => {
    if (initializedForId.current !== id) return;
    
    if (title !== lastSaved.current.title || content !== lastSaved.current.content) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      
      setSaveStatus("saving");
      
      timeoutRef.current = setTimeout(() => {
        saveChanges(title, content);
        lastSaved.current = { title, content };
      }, 1000);
    }
    
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [title, content, id, saveChanges]);

  const handleTogglePin = () => {
    if (!note) return;
    
    mutateFnRef.current(
      { id, data: { pinned: !note.pinned } },
      {
        onSuccess: (updatedData) => {
          queryClient.setQueryData(getGetNoteQueryKey(id), (old: any) => 
            old ? { ...old, pinned: updatedData.pinned } : old
          );
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
        }
      }
    );
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex flex-col h-full max-w-4xl mx-auto w-full p-6 space-y-8">
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-12 w-2/3" />
          </div>
          <Skeleton className="h-[60vh] w-full" />
        </div>
      </Layout>
    );
  }

  if (error || !note) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-full text-center p-6">
          <h2 className="text-xl font-bold mb-2">Note not found</h2>
          <p className="text-muted-foreground mb-6">This note may have been deleted or doesn't exist.</p>
          <Link href="/notes">
            <Button>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to notes
            </Button>
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col h-full max-w-4xl mx-auto w-full bg-background transition-colors duration-500">
        <header className="px-6 py-4 flex items-center justify-between sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-transparent">
          <div className="flex items-center gap-4">
            <Link href="/notes">
              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {saveStatus === "saving" && (
                <span className="flex items-center gap-1.5 opacity-70">
                  <Loader2 className="h-3 w-3 animate-spin" /> Saving...
                </span>
              )}
              {saveStatus === "saved" && (
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-500 transition-all duration-300">
                  <Check className="h-3 w-3" /> Saved
                </span>
              )}
            </div>
          </div>
          
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={handleTogglePin}
            className={`rounded-full transition-colors ${note.pinned ? 'text-secondary hover:text-secondary/80 bg-secondary/10' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <Pin className={`h-5 w-5 ${note.pinned ? 'fill-current' : ''}`} />
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto px-8 sm:px-12 pb-20">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled Note"
            className="w-full text-4xl sm:text-5xl font-bold font-serif bg-transparent border-none outline-none placeholder:text-muted-foreground/30 text-foreground py-6 tracking-tight focus:ring-0"
          />
          
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Start writing..."
            className="w-full min-h-[60vh] text-lg sm:text-xl bg-transparent border-none outline-none placeholder:text-muted-foreground/40 text-foreground/90 resize-none leading-relaxed focus:ring-0 pb-10"
            spellCheck="false"
          />
        </div>
      </div>
    </Layout>
  );
}