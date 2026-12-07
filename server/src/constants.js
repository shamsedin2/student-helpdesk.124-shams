const ROLES = ['student', 'technician', 'admin'];
const STAFF_ROLES = ['technician', 'admin'];
const STATUSES = ['Open', 'In Progress', 'Waiting for Student', 'Resolved', 'Closed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const CATEGORIES = [
  'Computer Hardware', 'Software', 'Wi-Fi/Internet', 'Password/Account',
  'Email', 'Classroom Technology', 'Printer', 'Other',
];
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/heic', 'image/heif'];

module.exports = { ROLES, STAFF_ROLES, STATUSES, PRIORITIES, CATEGORIES, ALLOWED_IMAGE_TYPES };
