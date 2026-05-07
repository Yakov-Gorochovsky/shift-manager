import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const getConfig = () => api.get('/config').then(r => r.data)
export const updateConfig = (data) => api.put('/config', data).then(r => r.data)
export const generateSchedule = () => api.post('/config/generate').then(r => r.data)
export const reassignAll = () => api.post('/schedule/reassign').then(r => r.data)

export const getShiftTypes = () => api.get('/shift-types').then(r => r.data)
export const createShiftType = (data) => api.post('/shift-types', data).then(r => r.data)
export const updateShiftType = (id, data) => api.put(`/shift-types/${id}`, data).then(r => r.data)
export const deleteShiftType = (id) => api.delete(`/shift-types/${id}`).then(r => r.data)

export const getRoles = () => api.get('/roles').then(r => r.data)
export const createRole = (data) => api.post('/roles', data).then(r => r.data)
export const deleteRole = (id) => api.delete(`/roles/${id}`).then(r => r.data)

export const getPeople = () => api.get('/people').then(r => r.data)
export const createPerson = (data) => api.post('/people', data).then(r => r.data)
export const updatePerson = (id, data) => api.put(`/people/${id}`, data).then(r => r.data)
export const deletePerson = (id) => api.delete(`/people/${id}`).then(r => r.data)

export const getAttendance = () => api.get('/attendance').then(r => r.data)
export const createAttendance = (data) => api.post('/attendance', data).then(r => r.data)
export const updateAttendance = (id, data) => api.put(`/attendance/${id}`, data).then(r => r.data)
export const deleteAttendance = (id) => api.delete(`/attendance/${id}`).then(r => r.data)
export const copyAttendance = (id, data) => api.post(`/attendance/copy/${id}`, data).then(r => r.data)

export const getSchedule = () => api.get('/schedule').then(r => r.data)
export const manualAssign = (shiftId, data) => api.post(`/schedule/shifts/${shiftId}/assign`, data).then(r => r.data)
export const removeAssignment = (assignmentId) => api.delete(`/schedule/assignments/${assignmentId}`).then(r => r.data)
