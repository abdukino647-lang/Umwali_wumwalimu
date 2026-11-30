// Instant loading state for exam pages so the button click feels immediate
export default function ExamLoading() {
  return (
    <div className="flex min-h-[65vh] items-center justify-center">
      <div className="flex flex-col items-center gap-4 text-cyan-200/80">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400/20 border-t-cyan-300" />
        <span className="text-sm font-medium">Gutegura ikizamini...</span>
      </div>
    </div>
  );
}
