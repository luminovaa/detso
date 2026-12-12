import { cleanupMulterFiles, createUploadMiddleware, extractAllRequestFiles } from "./upload-file";
import { NextFunction, Request, Response } from 'express';
import { ValidationError } from '../utils/error-handler';

const enforceMaxTotalFiles = (maxFiles: number) => {
    return async (req: Request, _res: Response, next: NextFunction) => {
        const files = extractAllRequestFiles(req);
        if (files.length > maxFiles) {
            await cleanupMulterFiles(files);
            return next(new ValidationError(`Maksimal ${maxFiles} foto per unggahan`));
        }
        next();
    };
};

export const uploadCustomerFiles = createUploadMiddleware({
    destination: (req: Request, file: Express.Multer.File, cb: (error: Error | null, destination: string) => void) => {
        // Gunakan path yang konsisten
        const basePath = 'storage/public/customer';
        
        if (file.fieldname === 'documents') {
            cb(null, `${basePath}/documents`);
        } else if (file.fieldname === 'photos') {
            cb(null, `${basePath}/photos`);
        } else {
            cb(new Error('Invalid fieldname'), '');
        }
    },
    allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
    maxFileSize: 5 * 1024 * 1024 // 5MB
}).fields([
    { name: 'documents', maxCount: 3 },
    { name: 'photos', maxCount: 8 }
]);

export const avatarUpload = createUploadMiddleware({
    destination: 'storage/public/profile',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/gif'],
    maxFileSize: 5 * 1024 * 1024, // 5MB
    fieldName: 'avatar'
});

export const serviceUpload = createUploadMiddleware({
    destination: 'storage/public/customer/photos',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/gif'],
    maxFileSize: 5 * 1024 * 1024, // 5MB
    fieldName: 'photos'
}).fields([
    { name: 'photos', maxCount: 8 }
])

const ticketMulter = createUploadMiddleware({
    destination: 'storage/public/tickets',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/gif'],
    maxFileSize: 5 * 1024 * 1024,
    fieldName: 'images'
}).fields([
    { name: 'images', maxCount: 8 },
    { name: 'image', maxCount: 1 }
]);

export const ticketUpload = [ticketMulter, enforceMaxTotalFiles(8)];

export const projectUpload = createUploadMiddleware({
    destination: 'storage/public/projects',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/gif'],
    maxFileSize: 5 * 1024 * 1024,
    fieldName: 'photos'
}).fields([
    { name: 'photos', maxCount: 8 }
]);

export const tenantUpload = createUploadMiddleware({
    destination: 'storage/public/tenants/logo',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/jpg', 'image/gif'],
    maxFileSize: 5 * 1024 * 1024,
    fieldName: 'image'
})

const scheduleMulter = createUploadMiddleware({
    destination: (_req: Request, file: Express.Multer.File, cb: (error: Error | null, destination: string) => void) => {
        if (file.fieldname === 'photos') {
            cb(null, 'storage/public/projects');
        } else if (file.fieldname === 'image') {
            cb(null, 'storage/public/schedules');
        } else {
            cb(new ValidationError(`Field upload tidak valid: ${file.fieldname}`), '');
        }
    },
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/gif'],
    maxFileSize: 5 * 1024 * 1024,
}).fields([
    { name: 'image', maxCount: 1 },
    { name: 'photos', maxCount: 8 }
]);

export const scheduleUpload = [scheduleMulter, enforceMaxTotalFiles(8)];
