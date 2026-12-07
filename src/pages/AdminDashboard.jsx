import { useState, useRef } from "react";
import { UploadCloud, Play, CheckCircle2, Users, FileText, X } from "lucide-react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";

export default function AdminDashboard() {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  // Handle file selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile({ name: file.name, size: (file.size / 1024).toFixed(1) + " KB" });
    }
  };

  // Handle drag and drop
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && (file.name.endsWith(".csv") || file.name.endsWith(".xlsx"))) {
      setSelectedFile({ name: file.name, size: (file.size / 1024).toFixed(1) + " KB" });
    } else {
      alert("Please upload a valid CSV or XLSX file.");
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <>
      <PageHeader
        title="Data Administration"
        subtitle="Manage data ingestion and processing"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Upload Section */}
        <SectionCard title="Upload Assessment Data" className="lg:col-span-2">
          <input
            type="file"
            accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileChange}
          />

          {!selectedFile ? (
            <div
              className={`border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${
                isDragging ? "border-aqua bg-aqua/5" : "border-border hover:border-muted hover:bg-subtle/30"
              }`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-12 h-12 rounded-full bg-subtle flex items-center justify-center mb-4">
                <UploadCloud className="w-6 h-6 text-teal" />
              </div>
              <h3 className="text-sm font-semibold text-ink">Drag & drop CSV files here, or click to browse</h3>
              <p className="text-xs text-muted mt-1">Supported formats: CSV, XLSX</p>
              <button 
                type="button"
                className="btn-primary mt-4"
                onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
              >
                Browse Files
              </button>
            </div>
          ) : (
            /* Selected File State */
            <div className="border border-border rounded-xl p-6 flex items-center justify-between bg-subtle/20">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-safe/10 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-safe" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">{selectedFile.name}</p>
                  <p className="text-xs text-muted mt-0.5">{selectedFile.size}</p>
                </div>
              </div>
              <button 
                onClick={clearFile}
                className="p-2 text-muted hover:text-over hover:bg-over/10 rounded-lg transition-colors"
                title="Remove file"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </SectionCard>

        {/* Data Processing Section */}
        <SectionCard title="Data Processing">
          <div className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b border-border/60">
              <span className="text-sm text-muted">Records ingested</span>
              <span className="text-sm font-semibold text-ink">1,754</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/60">
              <span className="text-sm text-muted">Files processed</span>
              <span className="text-sm font-semibold text-ink">5</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/60">
              <span className="text-sm text-muted">Last run</span>
              <span className="text-sm font-medium text-ink">2025-06-15 09:32</span>
            </div>
          </div>
          <button 
            className="btn-primary w-full mt-6 flex items-center justify-center gap-2 disabled:opacity-50"
            disabled={!selectedFile}
            onClick={() => {
              if (selectedFile) {
                alert(`Mock processing initiated for ${selectedFile.name}`);
                clearFile();
              }
            }}
          >
            <Play className="w-4 h-4" /> Run Cleaning Job
          </button>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ingestion Log */}
        <SectionCard title="Ingestion Log">
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-border">
                  <th className="py-3 pr-4 font-medium">File</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Records</th>
                  <th className="py-3 pl-4 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { file: "maharashtra_2025-26.csv", status: "Completed", records: 359, time: "2025-06-15 09:32" },
                  { file: "maharashtra_2024-25.csv", status: "Completed", records: 355, time: "2024-11-20 14:12" },
                  { file: "maharashtra_2023.csv", status: "Completed", records: 352, time: "2024-03-10 10:05" },
                  { file: "maharashtra_2022.csv", status: "Completed", records: 348, time: "2023-08-22 16:30" },
                  { file: "maharashtra_2020.csv", status: "Completed", records: 340, time: "2022-09-14 11:20" },
                ].map((row, i) => (
                  <tr key={i} className="border-b border-border/60">
                    <td className="py-3 pr-4 font-medium text-ink">{row.file}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-safe">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">{row.records}</td>
                    <td className="py-3 pl-4 text-right text-muted text-xs">{row.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* User Management */}
        <SectionCard 
          title={
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-muted" />
              <span>Users</span>
            </div>
          }
        >
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-border">
                  <th className="py-3 pr-4 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 pl-4 font-medium text-right">Role</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { name: "Guest User", email: "guest@hydroassist.in", role: "Guest", roleColor: "bg-subtle text-muted" },
                  { name: "Ravi Patil", email: "user@hydroassist.in", role: "User", roleColor: "bg-aqua/10 text-teal" },
                  { name: "Admin Officer", email: "admin@hydroassist.in", role: "Admin", roleColor: "bg-teal/10 text-teal" },
                ].map((user, i) => (
                  <tr key={i} className="border-b border-border/60">
                    <td className="py-3 pr-4 font-medium text-ink">{user.name}</td>
                    <td className="py-3 px-4 text-muted">{user.email}</td>
                    <td className="py-3 pl-4 text-right">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${user.roleColor}`}>
                        {user.role}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </>
  );
}