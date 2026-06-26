export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export interface Database {
    public: {
        Tables: {
            profiles: {
                Row: {
                    id: string
                    monthly_prompt_count: number
                    total_projects_count: number
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id: string
                    monthly_prompt_count?: number
                    total_projects_count?: number
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    monthly_prompt_count?: number
                    total_projects_count?: number
                    created_at?: string
                    updated_at?: string
                }
            }
            projects: {
                Row: {
                    id: string
                    user_id: string
                    title: string
                    last_accessed_at: string
                    is_archived: boolean
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id?: string
                    user_id: string
                    title: string
                    last_accessed_at?: string
                    is_archived?: boolean
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    user_id?: string
                    title?: string
                    last_accessed_at?: string
                    is_archived?: boolean
                    created_at?: string
                    updated_at?: string
                }
            }
            messages: {
                Row: {
                    id: string
                    project_id: string
                    role: 'user' | 'assistant'
                    content: Json
                    created_at: string
                }
                Insert: {
                    id?: string
                    project_id: string
                    role: 'user' | 'assistant'
                    content: Json
                    created_at?: string
                }
                Update: {
                    id?: string
                    project_id?: string
                    role?: 'user' | 'assistant'
                    content?: Json
                    created_at?: string
                }
            }
            generations: {
                Row: {
                    id: string
                    project_id: string
                    message_id: string
                    code: string
                    version: number
                    storage_path: string | null
                    created_at: string
                }
                Insert: {
                    id?: string
                    project_id: string
                    message_id: string
                    code: string
                    version: number
                    storage_path?: string | null
                    created_at?: string
                }
                Update: {
                    id?: string
                    project_id?: string
                    message_id?: string
                    code?: string
                    version?: number
                    storage_path?: string | null
                    created_at?: string
                }
            }
            assets: {
                Row: {
                    id: string
                    project_id: string
                    storage_path: string
                    original_name: string
                    size_bytes: number
                    created_at: string
                }
                Insert: {
                    id?: string
                    project_id: string
                    storage_path: string
                    original_name: string
                    size_bytes: number
                    created_at?: string
                }
                Update: {
                    id?: string
                    project_id?: string
                    storage_path?: string
                    original_name?: string
                    size_bytes?: number
                    created_at?: string
                }
            }
        },
        Functions: {
            deduct_architect_credit: {
                Args: {
                    p_user_id: string
                    p_reason: string
                }
                Returns: {
                    remaining_credits: number
                    success: boolean
                }[]
            }
        }
    }
}
