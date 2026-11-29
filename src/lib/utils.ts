import {clsx, type ClassValue} from 'clsx';
import {twMerge} from 'tailwind-merge';
/** Standard shadcn/ui class merger; reusable by future developers. */
export function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs))}
