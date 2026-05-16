import { useAdminListUsers, useAdminGetStats, useAdminDeleteUser, getAdminListUsersQueryKey, getAdminGetStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Trash2, Users, FileText, Activity, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import Layout from "@/components/Layout";

export default function Admin() {
  const queryClient = useQueryClient();
  
  const { data: users, isLoading: usersLoading } = useAdminListUsers();
  const { data: stats, isLoading: statsLoading } = useAdminGetStats();
  const deleteUser = useAdminDeleteUser();

  const handleDeleteUser = (id: string, email: string) => {
    if (confirm(`Are you absolutely sure you want to delete user ${email} and ALL their notes? This action cannot be undone.`)) {
      deleteUser.mutate(
        { userId: id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
            queryClient.invalidateQueries({ queryKey: getAdminGetStatsQueryKey() });
          }
        }
      );
    }
  };

  return (
    <Layout>
      <div className="flex flex-col h-full overflow-hidden bg-muted/20">
        <header className="px-6 py-6 border-b border-border bg-card">
          <h1 className="text-2xl font-bold tracking-tight">Platform Administration</h1>
          <p className="text-muted-foreground mt-1">Manage users and view platform statistics.</p>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Stats Overview */}
          <section>
            <h2 className="text-lg font-semibold mb-4">Overview</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {statsLoading ? (
                Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)
              ) : stats ? (
                <>
                  <StatCard 
                    title="Total Users" 
                    value={stats.total_users} 
                    icon={<Users className="h-5 w-5 text-primary" />} 
                  />
                  <StatCard 
                    title="Total Notes" 
                    value={stats.total_notes} 
                    icon={<FileText className="h-5 w-5 text-primary" />} 
                  />
                  <StatCard 
                    title="Notes (7 days)" 
                    value={stats.notes_this_week} 
                    icon={<Activity className="h-5 w-5 text-secondary" />} 
                  />
                  <StatCard 
                    title="Active Today" 
                    value={stats.active_users_today} 
                    icon={<Activity className="h-5 w-5 text-emerald-500" />} 
                  />
                </>
              ) : null}
            </div>
          </section>

          {/* Users Table */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">User Directory</h2>
            </div>
            
            <Card className="shadow-sm border-border/60">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-6 py-4 font-medium">User</th>
                      <th className="px-6 py-4 font-medium">Joined</th>
                      <th className="px-6 py-4 font-medium">Notes</th>
                      <th className="px-6 py-4 font-medium">Last Sign In</th>
                      <th className="px-6 py-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersLoading ? (
                      Array(5).fill(0).map((_, i) => (
                        <tr key={i} className="border-b border-border/50">
                          <td className="px-6 py-4"><Skeleton className="h-5 w-40" /></td>
                          <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                          <td className="px-6 py-4"><Skeleton className="h-5 w-16" /></td>
                          <td className="px-6 py-4"><Skeleton className="h-5 w-32" /></td>
                          <td className="px-6 py-4 flex justify-end"><Skeleton className="h-8 w-8" /></td>
                        </tr>
                      ))
                    ) : users?.map((user) => (
                      <tr key={user.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="px-6 py-4 font-medium text-foreground">{user.email}</td>
                        <td className="px-6 py-4 text-muted-foreground">
                          {format(new Date(user.created_at), 'MMM d, yyyy')}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium text-xs">
                            {user.note_count}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground">
                          {user.last_sign_in_at ? format(new Date(user.last_sign_in_at), 'MMM d, h:mm a') : 'Never'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => handleDeleteUser(user.id, user.email)}
                            disabled={deleteUser.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Delete user</span>
                          </Button>
                        </td>
                      </tr>
                    ))}
                    
                    {users?.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
                          <div className="flex flex-col items-center justify-center">
                            <AlertCircle className="h-8 w-8 mb-2 opacity-50" />
                            <p>No users found.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>
        </div>
      </div>
    </Layout>
  );
}

function StatCard({ title, value, icon }: { title: string, value: number, icon: React.ReactNode }) {
  return (
    <Card className="shadow-sm border-border/60">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">{value.toLocaleString()}</div>
      </CardContent>
    </Card>
  );
}