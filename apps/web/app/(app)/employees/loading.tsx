import { employeeLayout } from "./layout-classes";

export default function EmployeesLoading() {
  return (
    <div className={employeeLayout.page} aria-busy="true">
      <header className={employeeLayout.heading}>
        <h1 className={employeeLayout.title}>Karyawan</h1>
      </header>
      <div className={employeeLayout.panel}>
        <p className="hint" role="status">Memuat daftar karyawan…</p>
        <div className="stack" aria-hidden="true">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      </div>
    </div>
  );
}
