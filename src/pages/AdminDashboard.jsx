import { useState, useRef } from "react";
import {
  UploadCloud,
  Play,
  CheckCircle2,
  Users,
  FileText,
  X,
  Loader2,
} from "lucide-react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import { parseCSV } from "../utils/csvParser";

export default function AdminDashboard() {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [logs, setLogs] = useState([]); // Start empty, real only
  const fileInputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    setSelectedFile({
      name: file.name,
      size: (file.size / 1024).toFixed(1) + " KB",
    });

    parseCSV(file)
      .then((data) => {
        if (data.length > 0) {
          setFilePreview(data.slice(0, 3));
        }
      })
      .catch((err) => {
        alert(err.message);
        clearFile();
      });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith(".csv")) {
      handleFile(file);
    } else {
      alert("Please upload a valid CSV file.");
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    setFilePreview([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRunJob = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);

      const newLog = {
        file: selectedFile.name,
        status: "Completed",
        records: filePreview.length, // Real count from parsed data
        time: new Date()
          .toLocaleString("en-GB", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })
          .replace(",", ""),
      };

      setLogs([newLog, ...logs]);
      clearFile();
    }, 1500);
  };

  return (
    <>
      <PageHeader
        title="Data Administration"
        subtitle="Manage data ingestion and processing"
      />

      <div className="mb-6 p-4 rounded-xl bg-semcritical/10 border border-semcritical/20 text-sm text-ink">
        <strong>Demo:</strong> Uploads are validated and previewed but do not
        change the app's data.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <SectionCard title="Upload Assessment Data" className="lg:col-span-2">
          <input
            type="file"
            accept=".csv"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileChange}
          />

          {!selectedFile ? (
            <div
              className={`border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${isDragging ? "border-aqua bg-aqua/5" : "border-border hover:border-muted hover:bg-subtle/30"}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}>
              <div className="w-12 h-12 rounded-full bg-subtle flex items-center justify-center mb-4">
                <UploadCloud className="w-6 h-6 text-teal" />
              </div>
              <h3 className="text-sm font-semibold text-ink">
                Drag & drop CSV files here, or click to browse
              </h3>
              <p className="text-xs text-muted mt-1">Supported formats: CSV</p>
              <button
                type="button"
                className="btn-primary mt-4"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}>
                Browse Files
              </button>
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in slide-in-from-top-4">
              <div className="border border-border rounded-xl p-4 flex items-center justify-between bg-subtle/20">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-safe/10 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-safe" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      {selectedFile.size}
                    </p>
                  </div>
                </div>
                <button
                  onClick={clearFile}
                  className="p-2 text-muted hover:text-over hover:bg-over/10 rounded-lg transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {filePreview.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                    Data Preview (First 3 rows)
                  </p>
                  <div className="overflow-x-auto border border-border rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-subtle">
                        <tr>
                          {Object.keys(filePreview[0]).map((key) => (
                            <th
                              key={key}
                              className="px-3 py-2 text-left font-medium text-ink whitespace-nowrap">
                              {key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filePreview.map((row, i) => (
                          <tr key={i} className="border-t border-border">
                            {Object.values(row).map((val, j) => (
                              <td
                                key={j}
                                className="px-3 py-2 text-muted whitespace-nowrap">
                                {val}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Data Processing">
          <div className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b border-border/60">
              <span className="text-sm text-muted">Records ingested</span>
              <span className="text-sm font-semibold text-ink">
                {logs.length > 0 ? logs[0].records : 0}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-border/60">
              <span className="text-sm text-muted">Files processed</span>
              <span className="text-sm font-semibold text-ink">
                {logs.length}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-border/60">
              <span className="text-sm text-muted">Last run</span>
              <span className="text-sm font-medium text-ink">
                {logs.length > 0 ? logs[0].time : "—"}
              </span>
            </div>
          </div>
          <button
            className="btn-primary w-full mt-6 flex items-center justify-center gap-2 disabled:opacity-50"
            disabled={!selectedFile || isProcessing}
            onClick={handleRunJob}>
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Processing...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> Run Cleaning Job
              </>
            )}
          </button>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Ingestion Log">
          <div className="overflow-x-auto -mx-6 px-6 max-h-[400px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white z-10">
                <tr className="text-left text-xs text-muted border-b border-border">
                  <th className="py-3 pr-4 font-medium">File</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Records</th>
                  <th className="py-3 pl-4 font-medium text-right">
                    Timestamp
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-4 text-center text-muted text-xs">
                      No files processed yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-border/60 animate-in fade-in">
                      <td className="py-3 pr-4 font-medium text-ink">
                        {row.file}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-safe">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {row.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">{row.records}</td>
                      <td className="py-3 pl-4 text-right text-muted text-xs">
                        {row.time}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title={
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-muted" />
              <span>Users</span>
            </div>
          }>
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
                  {
                    name: "Guest User",
                    email: "guest@hydroassist.in",
                    role: "Guest",
                    roleColor: "bg-subtle text-muted",
                  },
                  {
                    name: "Ravi Patil",
                    email: "user@hydroassist.in",
                    role: "User",
                    roleColor: "bg-aqua/10 text-teal",
                  },
                  {
                    name: "Admin Officer",
                    email: "admin@hydroassist.in",
                    role: "Admin",
                    roleColor: "bg-teal/10 text-teal",
                  },
                ].map((user, i) => (
                  <tr key={i} className="border-b border-border/60">
                    <td className="py-3 pr-4 font-medium text-ink">
                      {user.name}
                    </td>
                    <td className="py-3 px-4 text-muted">{user.email}</td>
                    <td className="py-3 pl-4 text-right">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${user.roleColor}`}>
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
