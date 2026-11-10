export const getInitials = (name?: string | null, fallback: string = 'U'): string => {
  if (!name || typeof name !== 'string') return fallback;
  
  // Strip any email addresses before extracting initials
  const cleanName = name.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '').trim();
  if (!cleanName) return fallback;

  const parts = cleanName.split(/\s+/).filter(Boolean);
  
  if (parts.length >= 2) {
    // Return first letter of first name and first letter of last name
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  
  // If only one word, return up to first two letters
  return parts[0].substring(0, 2).toUpperCase();
};

export const cleanDisplayName = (user?: any, fallback?: string): string => {
  if (!user) return fallback || 'User';
  
  let first = (typeof user === 'string' ? user : (user.first_name || '')).trim();
  let last = (typeof user === 'object' ? (user.last_name || '') : '').trim();

  // If last_name is an email address, discard it
  if (last.includes('@')) {
    last = '';
  }
  // If first_name has @, strip email part
  if (first.includes('@')) {
    first = first.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]*/g, '').trim();
  }

  let full = `${first} ${last}`.trim();
  // Strip any residual email pattern anywhere in full, including truncated emails
  full = full.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]*/g, '').trim();

  if (full) return full;
  
  if (user.name && typeof user.name === 'string') {
    const cleanFromUname = user.name.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]*/g, '').trim();
    if (cleanFromUname) return cleanFromUname;
  }

  if (fallback) return fallback;
  if (user.role === 'SUPER_ADMIN') return 'Admin';
  if (user.role === 'STAFF') return 'Mentor';
  return 'Student';
};

export const getDisplayRole = (user?: any, isRoot?: boolean): string => {
  if (!user) return 'User';
  const role = (user.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN') return isRoot ? 'Root Admin' : 'Admin';
  if (role === 'STAFF' || role === 'INSTRUCTOR') return 'Mentor';
  if (role === 'STUDENT') return 'Student';
  return 'Mentor';
};

export const formatCreatorDisplay = (creator?: any): string => {
  if (!creator) return 'Hadescore Team';
  let name = typeof creator === 'string' ? creator : (creator.name || `${creator.first_name || ''} ${creator.last_name || ''}`.trim());
  if (!name) return 'Hadescore Team';
  
  const lower = name.toLowerCase();
  if (
    lower.includes('admin') ||
    lower.includes('super') ||
    lower.includes('root') ||
    lower.includes('hadescore.apex.technologies@gmail.com') ||
    (typeof creator === 'object' && (creator.role === 'SUPER_ADMIN' || creator.role === 'ADMIN'))
  ) {
    return 'Hadescore Team';
  }

  // Strip emails
  name = name.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]*/g, '').trim();
  if (!name || name.toLowerCase().includes('admin')) {
    return 'Hadescore Team';
  }
  return name;
};

