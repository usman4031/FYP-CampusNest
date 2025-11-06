import React from 'react';

const DashboardHeader = ({ 
  title, 
  loading, 
  lastRefresh, 
  onRefresh, 
  messageCount = 0,
  showRefreshButton = true 
}) => {
  return (
    <div className="flex justify-between items-center mb-6 ml-20">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-semibold text-blue-800 text-left">
          {title}
        </h1>
        {messageCount > 0 && (
          <span className="bg-blue-100 text-blue-800 text-sm font-medium px-2.5 py-0.5 rounded-full">
            {messageCount} message{messageCount !== 1 ? 's' : ''}
          </span>
        )}
      </div>
      
      {showRefreshButton && (
        <div className="flex items-center gap-4">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Refreshing...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh
              </>
            )}
          </button>
          <span className="text-sm text-gray-500">
            Last updated: {new Date(lastRefresh).toLocaleTimeString()}
          </span>
        </div>
      )}
    </div>
  );
};

export default DashboardHeader; 