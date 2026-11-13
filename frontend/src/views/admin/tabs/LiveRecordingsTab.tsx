'use client';

import React from 'react';
import LiveRecordingsTabBase from '../../staff/tabs/LiveRecordingsTab';

interface AdminLiveRecordingsTabProps {
  isAdmin?: boolean;
}

export const LiveRecordingsTab: React.FC<AdminLiveRecordingsTabProps> = ({ isAdmin = true }) => {
  return <LiveRecordingsTabBase isAdmin={isAdmin} />;
};

export default LiveRecordingsTab;
