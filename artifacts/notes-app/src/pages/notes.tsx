import { useState, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useListNotes, useCreateNote, useDeleteNote, useUpdateNote, getListNotesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { 
  Search, Plus, Pin, MoreVertical, Trash2, Clock, 
  FileText, ArrowRight, BookOpen
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import Layout from "@/components/Layout";

export default function Notes() {
  const [search, setSearch] = useState("");
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const { data: notes, isLoading, error } = useListNotes();
  const createNote = useCreateNote();
  const deleteNote = useDeleteNote();
  const updateNote = useUpdateNote();

  const handleCreate = () => {
    createNote.mutate(
      { data: { title: "Untitled Note", content: "" } },
      {
        onSuccess: (newNote) => {
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
          setLocation(`/notes/${newNote.id}`);
        }
      }
    );
  };

  const handleTogglePin = (id: string, currentlyPinned: boolean, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    updateNote.mutate(
      { id, data: { pinned: !currentlyPinned } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
        }
      }
    );
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this note?")) {
      deleteNote.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
          }
        }
      );
    }
  };

  const filteredNotes = useMemo(() => {
    if (!notes) return [];
    const lowerSearch = search.toLowerCase();
    return notes.filter(n => 
      n.title.toLowerCase().includes(lowerSearch) || 
      n.content.toLowerCase().includes(lowerSearch)
    );
  }, [notes, search]);

  const pinnedNotes = useMemo(() => filteredNotes.filter(n => n.pinned), [filteredNotes]);
  const regularNotes = useMemo(() => filteredNotes.filter(n => !n.pinned), [filteredNotes]);

  return (
    <Layout>
      <div className="flex flex-col h-full">
        <header className="px-6 py-4 border-b border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky top-0 z-10">
          <div className="relative w-full max-w-md group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
            <Input 
              placeholder="Search notes..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 bg-background border-border/60 focus-visible:border-primary w-full"
            />
          </div>
          
          <Button onClick={handleCreate} className="w-full sm:w-auto shadow-sm" disabled={createNote.isPending}>
            <Plus className="h-4 w-4 mr-2" />
            New Note
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto p-6 bg-background/50">
          {isLoading ? (
            <div className="space-y-6">
              <div className="space-y-4">
                <Skeleton className="h-6 w-32" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-40 rounded-xl" />)}
                </div>
              </div>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <div className="h-12 w-12 bg-destructive/10 text-destructive rounded-full flex items-center justify-center mb-4">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-medium">Failed to load notes</h3>
              <p className="text-muted-foreground mb-4">There was a problem fetching your notes.</p>
              <Button onClick={() => queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() })} variant="outline">
                Try again
              </Button>
            </div>
          ) : notes?.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto">
              <div className="h-20 w-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
                <BookOpen className="h-10 w-10" />
              </div>
              <h2 className="text-2xl font-bold font-serif mb-2">Capture your thoughts</h2>
              <p className="text-muted-foreground mb-8">
                Your quiet workspace is ready. Start writing down ideas, meeting notes, or daily tasks.
              </p>
              <Button onClick={handleCreate} size="lg" className="shadow-md hover:shadow-lg transition-all" disabled={createNote.isPending}>
                <Plus className="h-5 w-5 mr-2" />
                Create your first note
              </Button>
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <Search className="h-8 w-8 text-muted-foreground mb-4 opacity-50" />
              <h3 className="text-lg font-medium">No results found</h3>
              <p className="text-muted-foreground">Try adjusting your search query.</p>
            </div>
          ) : (
            <div className="space-y-10 pb-10">
              {pinnedNotes.length > 0 && (
                <section>
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4 flex items-center gap-2">
                    <Pin className="h-4 w-4" />
                    Pinned
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {pinnedNotes.map(note => (
                      <NoteCard 
                        key={note.id} 
                        note={note} 
                        onTogglePin={(e) => handleTogglePin(note.id, !!note.pinned, e)}
                        onDelete={(e) => handleDelete(note.id, e)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {regularNotes.length > 0 && (
                <section>
                  {pinnedNotes.length > 0 && (
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4 flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Recent
                    </h2>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {regularNotes.map(note => (
                      <NoteCard 
                        key={note.id} 
                        note={note} 
                        onTogglePin={(e) => handleTogglePin(note.id, !!note.pinned, e)}
                        onDelete={(e) => handleDelete(note.id, e)}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

function NoteCard({ 
  note, 
  onTogglePin, 
  onDelete 
}: { 
  note: any, 
  onTogglePin: (e: React.MouseEvent) => void,
  onDelete: (e: React.MouseEvent) => void
}) {
  return (
    <Link href={`/notes/${note.id}`} className="block group">
      <div className="bg-card border border-border/60 hover:border-primary/50 rounded-xl p-5 h-56 flex flex-col transition-all hover:shadow-md cursor-pointer relative overflow-hidden group-hover:-translate-y-1">
        
        <div className="flex items-start justify-between mb-3 gap-2">
          <h3 className="font-semibold text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
            {note.title || "Untitled Note"}
          </h3>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${note.pinned ? 'text-secondary hover:text-secondary opacity-100' : 'text-muted-foreground'}`}
              onClick={onTogglePin}
            >
              <Pin className={`h-4 w-4 ${note.pinned ? 'fill-current' : ''}`} />
            </Button>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={(e) => e.preventDefault()}>
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive cursor-pointer">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Note
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        
        <div className="flex-1 overflow-hidden relative">
          <p className="text-sm text-muted-foreground/80 whitespace-pre-wrap line-clamp-5 leading-relaxed">
            {note.content || "Empty note"}
          </p>
          <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-card to-transparent" />
        </div>
        
        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground/60 pt-3 border-t border-border/30">
          <span>{format(new Date(note.updated_at), 'MMM d, yyyy')}</span>
          <ArrowRight className="h-3 w-3 opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all text-primary" />
        </div>
      </div>
    </Link>
  );
}