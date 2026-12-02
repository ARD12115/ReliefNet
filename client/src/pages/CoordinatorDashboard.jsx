import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  FileText,
  Truck,
  MapPin,
  CheckCircle
} from 'lucide-react';
import { useCampStore } from '../store/campStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useRequestStore } from '../store/requestStore';
import { useTransferStore } from '../store/transferStore';
import { useAuthStore } from '../store/authStore';
import { useInventorySocket } from '../hooks/useSocket';
import api from '../services/api';
import { formatDistanceToNow } from 'date-fns';
import InventorySummary from '../components/InventorySummary';
import RecentRequests from '../components/RecentRequests';
import QuickActions from '../components/QuickActions';
import StatCard from '../components/StatCard';

const CoordinatorDashboard = () => {
  const { user } = useAuthStore();
  const { camps, fetchCamps, selectedCamp, fetchCampStats, isLoading: campsLoading } = useCampStore();
  const { fetchCampInventory, fetchSummary, isLoading: inventoryLoading } = useInventoryStore();
  const { fetchRequests, fetchStats: fetchRequestStats, isLoading: requestsLoading } = useRequestStore();
  const { fetchTransfers, fetchStats: fetchTransferStats, isLoading: transfersLoading } = useTransferStore();
  
  const [stats, setStats] = useState({
    inventory: null,
    requests: null,
    transfers: null
  });
  const [recentActivity, setRecentActivity] = useState([]);

  const campId = user?.campId;
  const [availableCamps, setAvailableCamps] = useState([]);
  const [selectedCampId, setSelectedCampId] = useState('');

  useEffect(() => {
    if (campId) {
      fetchCamps();
      fetchCampInventory(campId);
      fetchSummary(campId);
      fetchRequests({ campId, limit: 5 });
      fetchRequestStats(campId);
      fetchTransfers({ campId, limit: 5 });
      fetchTransferStats(campId);
      fetchCampStats(campId);
    } else {
      // Fetch available camps for coordinator to join
      fetchCamps().then(() => {
        setAvailableCamps(camps.filter(c => c.isActive));
      });
    }
  }, [campId, camps]);

  const joinCamp = async () => {
    if (!selectedCampId) return;
    try {
      await api.patch('/auth/join-camp', { campId: selectedCampId });
      // Refresh user data
      window.location.reload();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to join camp');
    }
  };

  // Real-time updates
  useInventorySocket(campId, {
    onInventoryUpdated: () => {
      if (campId) {
        fetchCampInventory(campId);
        fetchSummary(campId);
      }
    }
  });

  useEffect(() => {
    if (stats.inventory && stats.requests && stats.transfers) {
      const activity = [
        ...(stats.requests.byStatus || []).map(s => ({
          type: 'request',
          label: `${s.status} requests`,
          count: s.count,
          icon: FileText,
          color: 'text-primary-600'
        })),
        ...(stats.transfers.byStatus || []).map(s => ({
          type: 'transfer',
          label: `${s.status} transfers`,
          count: s.count,
          icon: Truck,
          color: 'text-warning-600'
        }))
      ].slice(0, 4);
      setRecentActivity(activity);
    }
  }, [stats.inventory, stats.requests, stats.transfers]);

  const statCards = [
    {
      title: 'Inventory Items',
      value: stats.inventory?.overall?.totalItems || 0,
      subtitle: `${stats.inventory?.overall?.lowStockCount || 0} low stock`,
      icon: Package,
      color: 'text-primary-600 bg-primary-100',
      trend: stats.inventory?.overall?.outOfStockCount > 0 ? 'danger' : 'success'
    },
    {
      title: 'Active Requests',
      value: stats.requests?.totalOpen || 0,
      subtitle: `${stats.requests?.byUrgency?.find(u => u.urgency === 'critical')?.count || 0} critical`,
      icon: FileText,
      color: 'text-danger-600 bg-danger-100',
      trend: stats.requests?.byUrgency?.find(u => u.urgency === 'critical')?.count > 0 ? 'danger' : 'neutral'
      },
      {
      title: 'Pending Transfers',
      value: stats.transfers?.byStatus?.find(s => s.status === 'proposed')?.count || 0,
      subtitle: `${stats.transfers?.byStatus?.find(s => s.status === 'in_transit')?.count || 0} in transit`,
      icon: Truck,
      color: 'text-warning-600 bg-warning-100',
      trend: 'neutral'
    },
    {
      title: 'Delivered This Month',
      value: stats.transfers?.totalDelivered || 0,
      subtitle: `${stats.transfers?.totalQuantityDelivered || 0} units moved`,
      icon: CheckCircle,
      color: 'text-green-600 bg-green-100',
      trend: 'success'
    }
  ];

  if (!campId) {
    return (
      <div className="card">
        <div className="card-body text-center py-12">
          <MapPin className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">No Camp Assigned</h3>
          <p className="text-slate-500 mb-4">Select a relief camp to join:</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <select
              value={selectedCampId}
              onChange={(e) => setSelectedCampId(e.target.value)}
              className="input w-full sm:w-64"
            >
              <option value="">Select a camp</option>
              {availableCamps.map(camp => (
                <option key={camp.id} value={camp.id}>{camp.name}</option>
              ))}
            </select>
            <button
              onClick={joinCamp}
              disabled={!selectedCampId}
              className="btn-primary"
            >
              Join Camp
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-4">
            If your camp is not listed, contact your administrator.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Coordinator Dashboard</h1>
          <p className="text-slate-500 mt-1">Manage inventory and requests for your camp</p>
        </div>
        <div className="flex gap-2">
          <Link to="/coordinator/inventory" className="btn-primary">
            <Package className="w-4 h-4" /> Manage Inventory
          </Link>
          <Link to="/coordinator/requests" className="btn-secondary">
            <FileText className="w-4 h-4" /> New Request
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Inventory Items"
          value={stats.inventory?.overall?.totalItems || 0}
          subtitle={`${stats.inventory?.overall?.lowStockCount || 0} low stock`}
          Icon={Package}
          color="text-primary-600 bg-primary-100"
          trend={stats.inventory?.overall?.outOfStockCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          title="Active Requests"
          value={stats.requests?.totalOpen || 0}
          subtitle={`${stats.requests?.byUrgency?.find(u => u.id === 'critical')?.count || 0} critical`}
          Icon={FileText}
          color="text-danger-600 bg-danger-100"
          trend={stats.requests?.byUrgency?.find(u => u.id === 'critical')?.count > 0 ? 'danger' : 'neutral'}
        />
        <StatCard
          title="Pending Transfers"
          value={stats.transfers?.byStatus?.find(s => s.id === 'proposed')?.count || 0}
          subtitle={`${stats.transfers?.byStatus?.find(s => s.id === 'in_transit')?.count || 0} in transit`}
          Icon={Truck}
          color="text-warning-600 bg-warning-100"
          trend="neutral"
        />
        <StatCard
          title="Delivered This Month"
          value={stats.transfers?.totalDelivered || 0}
          subtitle={`${stats.transfers?.totalQuantityDelivered || 0} units moved`}
          Icon={CheckCircle}
          color="text-green-600 bg-green-100"
          trend="success"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Inventory & Quick Actions */}
        <div className="lg:col-span-2 space-y-6">
          <InventorySummary campId={campId} />
          <QuickActions campId={campId} />
        </div>

        {/* Right Column - Recent Requests */}
        <div className="space-y-6">
          <RecentRequests campId={campId} />
          
          {/* Camp Info */}
          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold text-slate-900">Camp Information</h3>
            </div>
            <div className="card-body space-y-3">
              {selectedCamp && (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Status</span>
                    <span className={`badge ${selectedCamp.status === 'active' ? 'badge-success' : selectedCamp.status === 'full' ? 'badge-warning' : 'badge-slate'}`}>
                      {selectedCamp.status}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Capacity</span>
                    <span className="font-medium">{selectedCamp.capacity || 'Not set'}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Current Population</span>
                    <span className="font-medium">{selectedCamp.currentPopulation || 'Not set'}</span>
                  </div>
                  {selectedCamp.contactPerson && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Contact</span>
                      <span className="font-medium">{selectedCamp.contactPerson}</span>
                    </div>
                  )}
                  {selectedCamp.contactPhone && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Phone</span>
                      <span className="font-medium">{selectedCamp.contactPhone}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoordinatorDashboard;