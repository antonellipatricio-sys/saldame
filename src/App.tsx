import { resolveRoute } from './lib/resolveRoute';
import { SharedExpensesDashboard } from './pages/SharedExpensesDashboard';
import { SharedExpensesPage } from './pages/SharedExpensesPage';

function App() {
  const route = resolveRoute(window.location.pathname);

  return (
    <div className="min-h-dvh bg-brand-bg p-4 md:p-8 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="max-w-7xl mx-auto">
        {route.type === 'dashboard' ? (
          <SharedExpensesDashboard />
        ) : (
          <SharedExpensesPage groupId={route.groupId} />
        )}
      </div>
    </div>
  );
}

export default App;
