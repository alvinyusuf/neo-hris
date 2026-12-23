export default function EmployeesLoading() {
  return (
    <div className="stack" aria-busy="true" aria-live="polite">
      <div className="skeleton" style={{ width: "12rem", height: "2rem" }} />
      <div className="card stack">
        <div className="skeleton" style={{ width: "10rem" }} />
        <div className="skeleton" />
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
    </div>
  );
}
