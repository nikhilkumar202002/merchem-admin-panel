"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import DashboardLayout from "../../component/layout/Layout";
import BreadCrumbs from "../../component/common/BreadCrumbs";
import {
  createPublicTdsRequestApi,
  getTdsRequestsApi,
  getTdsRequestByIdApi,
  sendTdsRequestApi,
  updateTdsRequestStatusApi,
  sendTdsRequestEmailApi,
} from "../../utils/tdsRequest";
import {
  FileCheck,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Send,
  AlertTriangle,
  RotateCcw,
  User,
  Building,
  Calendar,
  FileText,
  ChevronLeft,
  ChevronRight,
  Eye,
  Copy,
  ExternalLink,
  Download,
  Info,
  X,
  Tag,
  RefreshCw,
  Mail,
  ShieldCheck,
  Package,
  MapPin,
  Phone,
} from "lucide-react";

export interface TdsRequestItem {
  id: string;
  referenceNumber: string;
  customerName: string;
  customerEmail: string;
  email?: string;
  company: string;
  phone?: string;
  location?: string;
  message?: string;
  productId: string;
  productName: string;
  productSlug?: string;
  category: string;
  subcategory: string;
  tdsFileName: string;
  tdsVersion: string;
  tdsAvailable: boolean;
  tdsUrl?: string | null;
  tdsDownloadUrl?: string | null;
  requestDate: string;
  timestamp: number;
  status: "Pending" | "Sending" | "Sent" | "Failed";
  sentAt?: string | null;
  lastAttemptDate?: string;
  failureReason?: string;
  attemptCount: number;
}

const formatDate = (dateStr?: string | null): string => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

const mapApiItemToTdsRequest = (item: any): TdsRequestItem => {
  const customer = item.customer || {};
  const product = item.product || {};
  const tds = item.tds || {};

  const customerName =
    customer.name ||
    item.name ||
    item.customer_name ||
    item.customerName ||
    "N/A";

  const customerEmail =
    customer.email ||
    item.email ||
    item.customer_email ||
    item.customerEmail ||
    "";

  const company =
    customer.company_name ||
    item.company_name ||
    item.company ||
    "Independent Buyer";

  const phone = customer.phone || item.phone || "";
  const location = customer.location || item.location || "";
  const message = item.message || "";

  const productId = String(product.id || item.product_id || item.productId || "");
  const productName = product.name || item.product_name || item.productName || "Product";
  const productSlug = product.slug || item.product_slug || "";
  const category =
    product.category?.name ||
    item.category_name ||
    item.category ||
    "General";
  const subcategory =
    product.subcategory?.name ||
    item.subcategory_name ||
    item.subcategory ||
    "";

  const isTdsAvailable =
    typeof tds.available === "boolean"
      ? tds.available
      : typeof item.tds_available === "boolean"
      ? item.tds_available
      : Boolean(tds.file_name || product.tds_document);

  const tdsFileName =
    tds.file_name ||
    item.tds_file_name ||
    product.tds_document ||
    item.tdsFileName ||
    (isTdsAvailable ? "Document.pdf" : "No TDS Document");

  const rawVersion = tds.version || item.tds_version || product.tds_version || item.tdsVersion;
  const tdsVersion = rawVersion
    ? String(rawVersion).startsWith("v")
      ? String(rawVersion)
      : `v${rawVersion}`
    : "v1.0";

  const tdsUrl = tds.url || tds.download_url || null;
  const tdsDownloadUrl = tds.download_url || tds.url || null;

  const rawStatus = String(item.status || "pending").toLowerCase();
  const status: "Pending" | "Sending" | "Sent" | "Failed" =
    rawStatus === "sent"
      ? "Sent"
      : rawStatus === "failed"
      ? "Failed"
      : rawStatus === "sending"
      ? "Sending"
      : "Pending";

  const requestDate = item.created_at ? formatDate(item.created_at) : (item.requestDate || "Just now");
  const timestamp = item.created_at ? new Date(item.created_at).getTime() : (item.timestamp || Date.now());

  let lastAttemptDate = item.last_attempt_date || item.lastAttemptDate;
  if (!lastAttemptDate) {
    if (status === "Sent" && item.sent_at) {
      lastAttemptDate = formatDate(item.sent_at);
    } else if (status === "Failed" && item.updated_at) {
      lastAttemptDate = formatDate(item.updated_at);
    } else if (item.updated_at && item.updated_at !== item.created_at) {
      lastAttemptDate = formatDate(item.updated_at);
    }
  }

  const failureReason = item.failure_reason || item.failureReason || undefined;
  const attemptCount =
    item.attempt_count ??
    item.attemptCount ??
    (status === "Sent" || status === "Failed" ? 1 : 0);

  const referenceNumber =
    item.reference_number ||
    item.referenceNumber ||
    (item.id ? `TDS-${String(item.id).padStart(4, "0")}` : `TDS-${Date.now()}`);

  return {
    id: String(item.id || referenceNumber),
    referenceNumber,
    customerName,
    customerEmail,
    email: customerEmail,
    company,
    phone,
    location,
    message,
    productId,
    productName,
    productSlug,
    category,
    subcategory,
    tdsFileName,
    tdsVersion,
    tdsAvailable: isTdsAvailable,
    tdsUrl,
    tdsDownloadUrl,
    requestDate,
    timestamp,
    status,
    sentAt: item.sent_at || null,
    lastAttemptDate,
    failureReason,
    attemptCount,
  };
};

export default function TdsRequestsPage() {
  const [requests, setRequests] = useState<TdsRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [paginationMeta, setPaginationMeta] = useState<{
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  }>({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState<"All" | "Pending" | "Sending" | "Sent" | "Failed">("All");

  // Selected Drawer State
  const [activeRequest, setActiveRequest] = useState<TdsRequestItem | null>(null);

  // Send Verification Modal State
  const [sendTargetRequest, setSendTargetRequest] = useState<TdsRequestItem | null>(null);
  const [isSendingProcess, setIsSendingProcess] = useState(false);

  // Public Form Modal Demo Simulation State
  const [isPublicModalDemoOpen, setIsPublicModalDemoOpen] = useState(false);
  const [demoFormData, setDemoFormData] = useState({
    productId: 2,
    productName: "VULCURE MBTS",
    fullName: "",
    email: "",
    company: "",
    phone: "",
    location: "",
    message: "",
  });
  const [demoSubmitSuccess, setDemoSubmitSuccess] = useState<string | null>(null);

  // Toast Feedback State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Fetch TDS Requests from backend API
  const fetchRequests = async (page = currentPage, pageSize = perPage) => {
    setIsLoading(true);
    try {
      const params: Record<string, any> = {
        page,
        per_page: pageSize,
      };

      const res: any = await getTdsRequestsApi(params);
      const rawList = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.data)
        ? res.data.data
        : res?.items || [];

      const mapped = rawList.map(mapApiItemToTdsRequest);
      setRequests(mapped);

      // Keep activeRequest in sync if drawer is open
      setActiveRequest((prev) => {
        if (!prev) return null;
        const updated = mapped.find((item: TdsRequestItem) => item.id === prev.id);
        return updated || prev;
      });

      if (res?.meta) {
        setPaginationMeta(res.meta);
        setCurrentPage(res.meta.current_page || page);
      } else {
        setPaginationMeta({
          current_page: page,
          per_page: pageSize,
          total: rawList.length,
          last_page: 1,
        });
      }
    } catch (err: any) {
      console.warn("Could not fetch TDS requests from API:", err);
      showToast(err?.message || "Could not fetch TDS requests from API");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests(1, perPage);
  }, []);

  // Dynamically extract unique products from requests
  const productOptions = useMemo(() => {
    const set = new Set<string>();
    requests.forEach((r) => {
      if (r.productName) set.add(r.productName);
    });
    return Array.from(set).sort();
  }, [requests]);

  // KPI Summary Statistics
  const stats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === "Pending").length;
    const sent = requests.filter((r) => r.status === "Sent").length;
    const failed = requests.filter((r) => r.status === "Failed").length;
    return { total, pending, sent, failed };
  }, [requests]);

  // Derived Filtered List
  const filteredRequests = useMemo(() => {
    return requests.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerEmail.toLowerCase().includes(q) ||
        item.company.toLowerCase().includes(q) ||
        item.referenceNumber.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        (item.location && item.location.toLowerCase().includes(q));

      const matchesProduct =
        selectedProduct === "All" || item.productName === selectedProduct;

      const matchesStatus =
        selectedStatus === "All" || item.status === selectedStatus;

      return matchesSearch && matchesProduct && matchesStatus;
    });
  }, [requests, searchQuery, selectedProduct, selectedStatus]);

  // Reset Filters
  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedProduct("All");
    setSelectedStatus("All");
  };


  // Execute Email Delivery (Server Transactional API)
  const handleConfirmSendTds = async () => {
    if (!sendTargetRequest) return;

    if (!sendTargetRequest.tdsAvailable) {
      showToast(`Cannot send: Product "${sendTargetRequest.productName}" has no uploaded TDS PDF.`);
      setSendTargetRequest(null);
      return;
    }

    setIsSendingProcess(true);

    try {
      const res: any = await sendTdsRequestApi(sendTargetRequest.id);
      showToast(res?.message || `TDS PDF "${sendTargetRequest.tdsFileName}" sent to ${sendTargetRequest.customerEmail}!`);
      await fetchRequests(currentPage, perPage);
    } catch (err: any) {
      console.error("Send TDS Error:", err);
      const errMsg =
        err?.data?.failure_reason ||
        err?.message ||
        err?.error ||
        "Failed to dispatch TDS email.";
      showToast(`Error: ${errMsg}`);
      await fetchRequests(currentPage, perPage);
    } finally {
      setIsSendingProcess(false);
      setSendTargetRequest(null);
    }
  };


  // Handle Public Demo Submission
  const handlePublicDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const res: any = await createPublicTdsRequestApi({
        product_id: demoFormData.productId || 2,
        name: demoFormData.fullName,
        company_name: demoFormData.company,
        email: demoFormData.email,
        phone: demoFormData.phone,
        location: demoFormData.location,
        message: demoFormData.message,
      });

      setDemoSubmitSuccess(res?.message || "TDS Request submitted successfully!");
      await fetchRequests(1, perPage);
    } catch (err: any) {
      console.warn("Public API submission error:", err);
      showToast(err?.message || "Failed to submit public request.");
    }

    setTimeout(() => {
      setDemoSubmitSuccess(null);
      setIsPublicModalDemoOpen(false);
      setDemoFormData({
        productId: 2,
        productName: "VULCURE MBTS",
        fullName: "",
        email: "",
        company: "",
        phone: "",
        location: "",
        message: "",
      });
    }, 2000);
  };

  return (
    <DashboardLayout activeNavId="tds-requests">
      <div className="space-y-6 w-full pb-16 select-none relative">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed top-20 right-6 z-50 bg-[#172126] text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold animate-in fade-in slide-in-from-top-2">
            <CheckCircle2 className="w-4 h-4 text-[#86EFAC]" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 1. PAGE HEADER                                                            */}
        {/* ========================================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            {/* Breadcrumb */}
            <BreadCrumbs
              items={[
                { label: "Website Management" },
                { label: "TDS Requests" },
              ]}
            />

            {/* Title & Subtitle */}
            <h1 className="text-2xl font-bold text-[#172126] tracking-tight">
              TDS Requests
            </h1>
            <p className="text-sm text-[#718096] mt-0.5">
              Review customer requests and send the correct technical data sheets for Merchem products.
            </p>
          </div>

          {/* Action buttons Right */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => fetchRequests(currentPage, perPage)}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-white border border-[#E5E7EB] hover:bg-[#F8FAFA] text-[#172126] text-sm font-semibold rounded-xl transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-60"
              title="Refresh requests from server"
            >
              <RefreshCw className={`w-4 h-4 text-[#718096] ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            {/* Test Public Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsPublicModalDemoOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#E5E7EB] hover:bg-[#FFF5F7] hover:border-[#980e27]/30 text-[#980e27] text-sm font-semibold rounded-xl transition-all cursor-pointer shadow-2xs shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-[#980e27]" />
              <span>Test Public Request Form</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. SUMMARY KPI CARDS                                                      */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Requests */}
          <div className="bg-white p-4.5 rounded-lg border border-[#E5E7EB] shadow-2xs flex items-center gap-4">
            <div className="p-3 rounded-md bg-[#F8FAFC] text-[#172126] border border-[#E5E7EB]">
              <FileCheck className="w-5 h-5 text-[#64748B]" />
            </div>
            <div>
              <span className="text-2xl font-bold text-[#172126] block leading-tight">
                {stats.total}
              </span>
              <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                Total Requests
              </span>
            </div>
          </div>

          {/* Pending */}
          <div className="bg-white p-4.5 rounded-lg border border-[#E5E7EB] shadow-2xs flex items-center gap-4">
            <div className="p-3 rounded-md bg-[#F8FAFC] text-[#D97706] border border-[#E5E7EB]">
              <Clock className="w-5 h-5 text-[#D97706]" />
            </div>
            <div>
              <span className="text-2xl font-bold text-[#172126] block leading-tight">
                {stats.pending}
              </span>
              <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                Pending Send
              </span>
            </div>
          </div>

          {/* Sent */}
          <div className="bg-white p-4.5 rounded-lg border border-[#E5E7EB] shadow-2xs flex items-center gap-4">
            <div className="p-3 rounded-md bg-[#F8FAFC] text-[#15803D] border border-[#E5E7EB]">
              <CheckCircle2 className="w-5 h-5 text-[#15803D]" />
            </div>
            <div>
              <span className="text-2xl font-bold text-[#172126] block leading-tight">
                {stats.sent}
              </span>
              <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                Sent to Email
              </span>
            </div>
          </div>

          {/* Failed */}
          <div className="bg-white p-4.5 rounded-lg border border-[#E5E7EB] shadow-2xs flex items-center gap-4">
            <div className="p-3 rounded-md bg-[#F8FAFC] text-[#DC2626] border border-[#E5E7EB]">
              <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
            </div>
            <div>
              <span className="text-2xl font-bold text-[#172126] block leading-tight">
                {stats.failed}
              </span>
              <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                Delivery Failed
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 3. SEARCH AND FILTERS TOOLBAR                                            */}
        {/* ========================================================================= */}
        <div className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-2xs space-y-3">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by customer, company, location, product, reference..."
                className="w-full h-10 pl-10 pr-4 bg-[#F3F5F6] text-sm text-[#172126] placeholder-[#718096] rounded-lg border border-transparent outline-hidden focus:border-[#980e27] focus:bg-white focus:ring-2 focus:ring-[#980e27]/20 transition-all"
              />
            </div>

            {/* Filter Controls Right */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Product Filter */}
              <div className="flex items-center gap-1.5 bg-[#F3F5F6] px-3 py-2 rounded-lg border border-transparent hover:border-[#E5E7EB]">
                <Package className="w-3.5 h-3.5 text-[#718096]" />
                <select
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  className="bg-transparent text-xs font-medium text-[#172126] outline-hidden cursor-pointer"
                >
                  <option value="All">All Products</option>
                  {productOptions.map((prod) => (
                    <option key={prod} value={prod}>
                      {prod}
                    </option>
                  ))}
                </select>
              </div>

              {/* Delivery Status Filter */}
              <div className="flex items-center gap-1.5 bg-[#F3F5F6] px-3 py-2 rounded-lg border border-transparent hover:border-[#E5E7EB]">
                <Filter className="w-3.5 h-3.5 text-[#718096]" />
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as any)}
                  className="bg-transparent text-xs font-medium text-[#172126] outline-hidden cursor-pointer"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Sending">Sending</option>
                  <option value="Sent">Sent</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>

              {/* Reset Filters */}
              {(searchQuery || selectedProduct !== "All" || selectedStatus !== "All") && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 px-3 py-2 bg-[#FFF5F7] text-[#980e27] hover:bg-[#980e27] hover:text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer border border-[#980e27]/20"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* 4. TDS REQUESTS DATA TABLE                                                */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
          {isLoading && requests.length === 0 ? (
            /* Loading State */
            <div className="p-16 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-[#980e27] animate-spin mx-auto" />
              <p className="text-sm font-bold text-[#172126]">Loading TDS Requests...</p>
              <p className="text-xs text-[#718096]">Fetching the latest submissions from Merchem server.</p>
            </div>
          ) : filteredRequests.length === 0 ? (
            /* Empty State */
            <div className="p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#FFF5F7] text-[#980e27] flex items-center justify-center mx-auto border border-[#980e27]/20">
                <FileCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#172126]">No TDS requests found</h3>
                <p className="text-xs text-[#718096] mt-1 max-w-sm mx-auto">
                  No requests matched your search query or status filter. Try resetting your filter options.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#980e27] text-white text-xs font-semibold rounded-lg shadow-xs hover:bg-[#7A0B1F] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFA] border-b border-[#E5E7EB]">
                    {/* Reference & Customer */}
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#718096] uppercase tracking-wider min-w-[200px]">
                      Customer & Reference
                    </th>

                    {/* Company */}
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#718096] uppercase tracking-wider">
                      Company & Location
                    </th>

                    {/* Requested Product */}
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#718096] uppercase tracking-wider min-w-[220px]">
                      Requested Product
                    </th>

                    {/* Request Date */}
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#718096] uppercase tracking-wider">
                      Request Date
                    </th>

                    {/* TDS Availability */}
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#718096] uppercase tracking-wider">
                      TDS Document
                    </th>

                    {/* Delivery Status */}
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#718096] uppercase tracking-wider">
                      Delivery Status
                    </th>

                    {/* Actions */}
                    <th className="py-3.5 px-5 text-xs font-semibold text-[#718096] uppercase tracking-wider text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredRequests.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setActiveRequest(item)}
                      className="cursor-pointer transition-colors hover:bg-[#F8FAFA]/80"
                    >

                        {/* Customer & Reference */}
                        <td className="py-4 px-5 text-sm font-medium text-[#172126]">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#172126] block">
                                {item.customerName}
                              </span>
                              <span className="font-mono text-[10px] text-[#980e27] bg-[#FFF5F7] px-1.5 py-0.5 rounded-sm border border-[#980e27]/15">
                                #{item.referenceNumber}
                              </span>
                            </div>
                            <span className="text-xs text-[#64748B] block">
                              {item.customerEmail || "No email provided"}
                            </span>
                          </div>
                        </td>

                        {/* Company & Location */}
                        <td className="py-4 px-5 text-xs font-semibold text-[#475569]">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Building className="w-3.5 h-3.5 text-[#718096] shrink-0" />
                              <span>{item.company}</span>
                            </div>
                            {item.location && (
                              <div className="flex items-center gap-1 text-[11px] text-[#718096] font-normal pl-5">
                                <MapPin className="w-3 h-3 text-[#718096] shrink-0" />
                                <span>{item.location}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Requested Product */}
                        <td className="py-4 px-5 text-xs">
                          <div className="space-y-1">
                            <span className="font-bold text-[#172126] block">
                              {item.productName}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#475569] text-[10px] font-semibold">
                              <Tag className="w-3 h-3 text-[#980e27]" />
                              {item.category} {item.subcategory ? `• ${item.subcategory}` : ""}
                            </span>
                          </div>
                        </td>

                        {/* Request Date */}
                        <td className="py-4 px-5 text-xs text-[#64748B]">
                          {item.requestDate}
                        </td>

                        {/* TDS Availability Indicator */}
                        <td className="py-4 px-5 text-xs">
                          {item.tdsAvailable ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 text-[#087F5B] font-semibold bg-[#E6F4EA] px-2 py-0.5 rounded-full text-[11px] border border-[#087F5B]/20">
                                  <FileText className="w-3 h-3" />
                                  <span className="truncate max-w-[150px]" title={item.tdsFileName}>
                                    {item.tdsFileName}
                                  </span>
                                </span>
                                {item.tdsUrl && (
                                  <a
                                    href={item.tdsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-[#718096] hover:text-[#980e27] p-1 rounded-sm hover:bg-[#FFF5F7] transition-colors"
                                    title="Open TDS PDF document"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                              <span className="text-[10px] text-[#718096] block font-mono pl-1">
                                Version {item.tdsVersion}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#DC2626] font-semibold bg-[#FFF5F5] px-2 py-0.5 rounded-full text-[11px] border border-[#FEB2B2]">
                              <AlertTriangle className="w-3 h-3" />
                              No TDS Uploaded
                            </span>
                          )}
                        </td>

                        {/* Delivery Status Badges */}
                        <td className="py-4 px-5 text-sm">
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                item.status === "Pending"
                                  ? "bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]"
                                  : item.status === "Sending"
                                  ? "bg-[#E0F2FE] text-[#0369A1] border border-[#0369A1]/20"
                                  : item.status === "Sent"
                                  ? "bg-[#E6F4EA] text-[#087F5B] border border-[#087F5B]/20"
                                  : "bg-[#FFF5F5] text-[#DC2626] border border-[#FEB2B2]"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  item.status === "Pending"
                                    ? "bg-[#D97706]"
                                    : item.status === "Sending"
                                    ? "bg-[#0369A1]"
                                    : item.status === "Sent"
                                    ? "bg-[#087F5B]"
                                    : "bg-[#DC2626]"
                                }`}
                              />
                              {item.status}
                            </span>
                            {item.status === "Failed" && item.failureReason && (
                              <span className="block text-[10px] text-[#DC2626] truncate max-w-[190px]" title={item.failureReason}>
                                {item.failureReason}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Row Actions */}
                        <td className="py-4 px-5 text-sm text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setActiveRequest(item)}
                              className="p-1.5 text-[#718096] hover:text-[#980e27] hover:bg-[#FFF5F7] rounded-md transition-colors cursor-pointer"
                              title="View Request Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setSendTargetRequest(item)}
                              disabled={!item.tdsAvailable}
                              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                                item.status === "Sent"
                                  ? "text-[#718096] hover:text-[#087F5B] hover:bg-[#E6F4EA]"
                                  : item.status === "Failed"
                                  ? "text-[#DC2626] hover:bg-[#FFF5F5]"
                                  : "text-[#980e27] hover:bg-[#FFF5F7]"
                              } disabled:opacity-40 disabled:cursor-not-allowed`}
                              title={
                                !item.tdsAvailable
                                  ? "Cannot send: No TDS PDF document uploaded"
                                  : item.status === "Failed"
                                  ? "Retry Delivery"
                                  : item.status === "Sent"
                                  ? "Resend TDS"
                                  : "Send TDS to Email"
                              }
                            >
                              {item.status === "Failed" ? (
                                <RefreshCw className="w-4 h-4" />
                              ) : (
                                <Send className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 border-t border-[#E5E7EB] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#718096]">
            <div className="flex items-center gap-3">
              <span>
                Showing {filteredRequests.length > 0 ? (currentPage - 1) * perPage + 1 : 0} to{" "}
                {Math.min(currentPage * perPage, paginationMeta.total || filteredRequests.length)} of{" "}
                {paginationMeta.total || requests.length} requests
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-gray-300">|</span>
                <span>Rows per page:</span>
                <select
                  value={perPage}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPerPage(val);
                    fetchRequests(1, val);
                  }}
                  className="bg-[#F3F5F6] text-xs font-medium text-[#172126] px-2 py-1 rounded-md outline-hidden border border-[#E5E7EB] cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fetchRequests(currentPage - 1, perPage)}
                disabled={currentPage <= 1 || isLoading}
                className="p-1.5 border border-[#E5E7EB] rounded-md hover:bg-[#F8FAFA] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 bg-[#980e27] text-white font-semibold rounded-md">
                {currentPage}
              </span>
              <button
                type="button"
                onClick={() => fetchRequests(currentPage + 1, perPage)}
                disabled={currentPage >= (paginationMeta.last_page || 1) || isLoading}
                className="p-1.5 border border-[#E5E7EB] rounded-md hover:bg-[#F8FAFA] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 5. REQUEST DETAILS SLIDE-OVER DRAWER                                     */}
        {/* ========================================================================= */}
        {activeRequest && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-xl h-full shadow-2xl flex flex-col justify-between border-l border-[#E5E7EB] overflow-y-auto">
              {/* Drawer Header */}
              <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F8FAFA]">
                <div className="flex items-center gap-2">
                  <FileCheck className="w-5 h-5 text-[#980e27]" />
                  <div>
                    <h3 className="text-base font-bold text-[#172126]">
                      Request Ref #{activeRequest.referenceNumber}
                    </h3>
                    <span className="text-xs text-[#718096]">
                      Received on {activeRequest.requestDate}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRequest(null)}
                  className="p-1.5 text-[#718096] hover:text-[#172126] hover:bg-[#E5E7EB] rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Content Body */}
              <div className="p-6 space-y-6 flex-1">
                {/* Status Header Banner */}
                <div
                  className={`p-4 rounded-xl border flex items-center justify-between ${
                    activeRequest.status === "Sent"
                      ? "bg-[#E6F4EA] border-[#087F5B]/20 text-[#087F5B]"
                      : activeRequest.status === "Failed"
                      ? "bg-[#FFF5F5] border-[#FEB2B2] text-[#DC2626]"
                      : "bg-[#FEF3C7] border-[#FDE68A] text-[#D97706]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {activeRequest.status === "Sent" ? (
                      <CheckCircle2 className="w-5 h-5 text-[#087F5B]" />
                    ) : activeRequest.status === "Failed" ? (
                      <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
                    ) : (
                      <Clock className="w-5 h-5 text-[#D97706]" />
                    )}
                    <div>
                      <span className="text-sm font-bold block">
                        Status: {activeRequest.status}
                      </span>
                      <span className="text-xs opacity-90">
                        {activeRequest.status === "Sent"
                          ? `Delivered on ${activeRequest.lastAttemptDate || "Recent"}`
                          : activeRequest.status === "Failed"
                          ? `Attempt failed on ${activeRequest.lastAttemptDate || "Recent"}`
                          : "Awaiting administrator dispatch"}
                      </span>
                    </div>
                  </div>

                  <span className="text-xs font-mono font-bold bg-white/70 px-2 py-1 rounded-md">
                    Attempts: {activeRequest.attemptCount}
                  </span>
                </div>

                {/* Failure Reason Alert if Failed */}
                {activeRequest.status === "Failed" && activeRequest.failureReason && (
                  <div className="p-3 bg-[#FFF5F5] border border-[#FEB2B2] rounded-xl text-xs text-[#DC2626] space-y-1">
                    <span className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                      Failure Reason:
                    </span>
                    <p className="pl-5 text-[#991B1B] font-medium">{activeRequest.failureReason}</p>
                  </div>
                )}

                {/* Customer Information Card */}
                <div className="bg-[#F8FAFA] p-4 rounded-xl border border-[#E5E7EB] space-y-3">
                  <span className="text-xs font-bold text-[#172126] uppercase tracking-wider block">
                    Customer Information
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#718096] block">Full Name</span>
                      <span className="font-bold text-[#172126] text-sm">
                        {activeRequest.customerName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096] block">Company</span>
                      <span className="font-semibold text-[#172126]">
                        {activeRequest.company}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096] block">Email Address</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[#172126]">
                          {activeRequest.customerEmail || "N/A"}
                        </span>
                        {activeRequest.customerEmail && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(activeRequest.customerEmail);
                              showToast("Email copied to clipboard!");
                            }}
                            className="p-1 text-[#718096] hover:text-[#980e27] rounded-sm hover:bg-white transition-colors cursor-pointer"
                            title="Copy email"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    {activeRequest.phone ? (
                      <div>
                        <span className="text-[#718096] block">Phone Number</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#172126]">
                            {activeRequest.phone}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(activeRequest.phone || "");
                              showToast("Phone number copied!");
                            }}
                            className="p-1 text-[#718096] hover:text-[#980e27] rounded-sm hover:bg-white transition-colors cursor-pointer"
                            title="Copy phone"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ) : null}
                    {activeRequest.location ? (
                      <div>
                        <span className="text-[#718096] block">Location</span>
                        <span className="font-semibold text-[#172126]">
                          {activeRequest.location}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {activeRequest.message && (
                    <div className="pt-2 border-t border-[#E5E7EB]">
                      <span className="text-[#718096] block text-[11px]">Customer Message:</span>
                      <p className="text-xs text-[#172126] mt-0.5 bg-white p-2.5 rounded-lg border border-[#E5E7EB]">
                        {activeRequest.message}
                      </p>
                    </div>
                  )}
                </div>

                {/* Requested Product & TDS Info Card */}
                <div className="bg-[#F8FAFA] p-4 rounded-xl border border-[#E5E7EB] space-y-3">
                  <span className="text-xs font-bold text-[#172126] uppercase tracking-wider block">
                    Product & TDS PDF Document Information
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#718096] block">Requested Product</span>
                      <span className="font-bold text-[#980e27] text-sm">
                        {activeRequest.productName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096] block">Category / Subcategory</span>
                      <span className="font-semibold text-[#172126]">
                        {activeRequest.category} {activeRequest.subcategory ? `(${activeRequest.subcategory})` : ""}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-[#E5E7EB] flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-5 h-5 text-[#980e27]" />
                      <div>
                        <span className="text-xs font-bold text-[#172126] block">
                          {activeRequest.tdsFileName}
                        </span>
                        <span className="text-[10px] text-[#718096] font-mono">
                          Document Version: {activeRequest.tdsVersion}
                        </span>
                      </div>
                    </div>

                    {activeRequest.tdsAvailable && (activeRequest.tdsUrl || activeRequest.tdsDownloadUrl) ? (
                      <div className="flex items-center gap-2">
                        {activeRequest.tdsUrl && (
                          <a
                            href={activeRequest.tdsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-[#FFF5F7] hover:bg-[#980e27] hover:text-white text-[#980e27] text-xs font-semibold rounded-lg border border-[#980e27]/20 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                            title="Open TDS PDF"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>View PDF</span>
                          </a>
                        )}
                        {activeRequest.tdsDownloadUrl && (
                          <a
                            href={activeRequest.tdsDownloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-white hover:bg-[#F8FAFA] text-[#475569] text-xs font-semibold rounded-lg border border-[#E5E7EB] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                            title="Download TDS PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </a>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-[#DC2626] font-semibold bg-[#FFF5F5] px-2.5 py-1 rounded-md border border-[#FEB2B2] inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        No PDF Uploaded
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Drawer Footer Actions */}
              <div className="p-4 border-t border-[#E5E7EB] bg-[#F8FAFA] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveRequest(null)}
                  className="px-4 py-2 bg-white hover:bg-[#F8FAFA] border border-[#E5E7EB] text-[#475569] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => setSendTargetRequest(activeRequest)}
                  disabled={!activeRequest.tdsAvailable}
                  className="px-5 py-2 bg-[#980e27] hover:bg-[#7A0B1F] disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer inline-flex items-center gap-2 disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {activeRequest.status === "Sent"
                      ? "Resend TDS Email"
                      : activeRequest.status === "Failed"
                      ? "Retry Send TDS"
                      : "Send TDS to Customer"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 6. SEND VERIFICATION CONFIRMATION MODAL                                  */}
        {/* ========================================================================= */}
        {sendTargetRequest && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <div className="bg-white rounded-2xl p-6 max-w-lg w-full border border-[#E5E7EB] shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FFF5F7] text-[#980e27] flex items-center justify-center border border-[#980e27]/20 shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#172126]">
                    Confirm Email Delivery
                  </h3>
                  <p className="text-xs text-[#718096]">
                    Verify recipient email and attached product PDF document details before sending.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-[#F8FAFA] rounded-xl border border-[#E5E7EB] space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-[#E5E7EB]">
                  <span className="text-[#718096]">Recipient Email:</span>
                  <span className="font-bold text-[#172126]">
                    {sendTargetRequest.customerEmail}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E5E7EB]">
                  <span className="text-[#718096]">Customer Name:</span>
                  <span className="font-semibold text-[#172126]">
                    {sendTargetRequest.customerName} ({sendTargetRequest.company})
                  </span>
                </div>
                {sendTargetRequest.location && (
                  <div className="flex justify-between py-1 border-b border-[#E5E7EB]">
                    <span className="text-[#718096]">Customer Location:</span>
                    <span className="font-semibold text-[#172126]">
                      {sendTargetRequest.location}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-[#E5E7EB]">
                  <span className="text-[#718096]">Requested Product:</span>
                  <span className="font-bold text-[#980e27]">
                    {sendTargetRequest.productName}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#718096]">Attached PDF Document:</span>
                  <span className="font-semibold text-[#172126] flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-[#087F5B]" />
                    {sendTargetRequest.tdsFileName} ({sendTargetRequest.tdsVersion})
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-[#718096]">
                Clicking confirm will execute transactional server email dispatch with attached PDF.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSendTargetRequest(null)}
                  disabled={isSendingProcess}
                  className="px-4 py-2 border border-[#E5E7EB] text-xs font-semibold text-[#475569] rounded-xl hover:bg-[#F8FAFA]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSendTds}
                  disabled={isSendingProcess}
                  className="px-5 py-2 bg-[#980e27] hover:bg-[#7A0B1F] text-white text-xs font-semibold rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-2"
                >
                  {isSendingProcess ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Sending Email...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Confirm & Send TDS</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}



        {/* ========================================================================= */}
        {/* 8. PUBLIC PRODUCT PAGE REQUEST TDS MODAL DEMO SIMULATION                  */}
        {/* ========================================================================= */}
        {isPublicModalDemoOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full border border-[#E5E7EB] shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#980e27]" />
                  <h3 className="text-base font-bold text-[#172126]">
                    Request Technical Data Sheet (TDS)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPublicModalDemoOpen(false)}
                  className="p-1 text-[#718096] hover:text-[#172126]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {demoSubmitSuccess ? (
                <div className="p-6 text-center space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-[#087F5B] mx-auto" />
                  <h4 className="text-base font-bold text-[#172126]">{demoSubmitSuccess}</h4>
                  <p className="text-xs text-[#718096]">
                    Thank you! Our technical team will review your request and send the official TDS PDF to your email address shortly.
                  </p>
                </div>
              ) : (
                <form onSubmit={handlePublicDemoSubmit} className="space-y-4 text-xs">
                  {/* Target Product Selector / Name */}
                  <div className="p-3 rounded-xl bg-[#FFF5F7] border border-[#980e27]/20 space-y-2">
                    <span className="text-[10px] text-[#718096] uppercase font-semibold block">
                      Target Chemical Product
                    </span>
                    <select
                      value={demoFormData.productId}
                      onChange={(e) => {
                        const pid = Number(e.target.value);
                        const pName = pid === 2 ? "VULCURE MBTS" : pid === 1 ? "VULCURE MBT" : "ZIRAM";
                        setDemoFormData({ ...demoFormData, productId: pid, productName: pName });
                      }}
                      className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#980e27] outline-hidden cursor-pointer"
                    >
                      <option value={2}>VULCURE MBTS (ID: 2)</option>
                      <option value={1}>VULCURE MBT (ID: 1)</option>
                      <option value={24}>ZIRAM (ID: 24)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-[#172126]">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={demoFormData.fullName}
                      onChange={(e) => setDemoFormData({ ...demoFormData, fullName: e.target.value })}
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full h-9 px-3 bg-white text-xs rounded-lg border border-[#DDE3E0] outline-hidden focus:border-[#980e27]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-[#172126]">Business Email *</label>
                    <input
                      type="email"
                      required
                      value={demoFormData.email}
                      onChange={(e) => setDemoFormData({ ...demoFormData, email: e.target.value })}
                      placeholder="ramesh@company.com"
                      className="w-full h-9 px-3 bg-white text-xs rounded-lg border border-[#DDE3E0] outline-hidden focus:border-[#980e27]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block font-semibold text-[#172126]">Company Name</label>
                      <input
                        type="text"
                        value={demoFormData.company}
                        onChange={(e) => setDemoFormData({ ...demoFormData, company: e.target.value })}
                        placeholder="Company Ltd"
                        className="w-full h-9 px-3 bg-white text-xs rounded-lg border border-[#DDE3E0] outline-hidden focus:border-[#980e27]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold text-[#172126]">Phone Number</label>
                      <input
                        type="text"
                        value={demoFormData.phone}
                        onChange={(e) => setDemoFormData({ ...demoFormData, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="w-full h-9 px-3 bg-white text-xs rounded-lg border border-[#DDE3E0] outline-hidden focus:border-[#980e27]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-[#172126]">Location</label>
                    <input
                      type="text"
                      value={demoFormData.location}
                      onChange={(e) => setDemoFormData({ ...demoFormData, location: e.target.value })}
                      placeholder="e.g. Kochi, India"
                      className="w-full h-9 px-3 bg-white text-xs rounded-lg border border-[#DDE3E0] outline-hidden focus:border-[#980e27]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-[#172126]">Application / Notes</label>
                    <textarea
                      rows={2}
                      value={demoFormData.message}
                      onChange={(e) => setDemoFormData({ ...demoFormData, message: e.target.value })}
                      placeholder="Brief note regarding intended application..."
                      className="w-full p-2 bg-white text-xs rounded-lg border border-[#DDE3E0] outline-hidden focus:border-[#980e27]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsPublicModalDemoOpen(false)}
                      className="px-4 py-2 border border-[#E5E7EB] text-xs font-semibold text-[#475569] rounded-lg hover:bg-[#F8FAFA]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#980e27] hover:bg-[#7A0B1F] text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                    >
                      Submit Request
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
