export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string
          created_at: string
          full_name: string
          id: number
          is_default: boolean
          line1: string
          line2: string | null
          phone: string
          pincode: string
          state: string
          user_id: string
        }
        Insert: {
          city: string
          created_at?: string
          full_name: string
          id?: never
          is_default?: boolean
          line1: string
          line2?: string | null
          phone: string
          pincode: string
          state: string
          user_id: string
        }
        Update: {
          city?: string
          created_at?: string
          full_name?: string
          id?: never
          is_default?: boolean
          line1?: string
          line2?: string | null
          phone?: string
          pincode?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: number
          summary: string | null
        }
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          summary?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          summary?: string | null
        }
        Relationships: []
      }
      brands: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: never
          is_active?: boolean
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: never
          is_active?: boolean
          name?: string
          slug?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          product_id: number
          quantity: number
          updated_at: string
          user_id: string
        }
        Insert: {
          product_id: number
          quantity: number
          updated_at?: string
          user_id: string
        }
        Update: {
          product_id?: number
          quantity?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          id: number
          image_path: string | null
          is_active: boolean
          name: string
          parent_id: number | null
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          id?: never
          image_path?: string | null
          is_active?: boolean
          name: string
          parent_id?: number | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          id?: never
          image_path?: string | null
          is_active?: boolean
          name?: string
          parent_id?: number | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_products: {
        Row: {
          collection_id: number
          product_id: number
          sort_order: number
        }
        Insert: {
          collection_id: number
          product_id: number
          sort_order?: number
        }
        Update: {
          collection_id?: number
          product_id?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "collection_products_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          show_on_home: boolean
          slug: string
          sort_order: number
          title: string
        }
        Insert: {
          created_at?: string
          id?: never
          is_active?: boolean
          show_on_home?: boolean
          slug: string
          sort_order?: number
          title: string
        }
        Update: {
          created_at?: string
          id?: never
          is_active?: boolean
          show_on_home?: boolean
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          id: number
          is_read: boolean
          message: string
          name: string
          phone: string
          topic: string
        }
        Insert: {
          created_at?: string
          id?: never
          is_read?: boolean
          message: string
          name: string
          phone: string
          topic: string
        }
        Update: {
          created_at?: string
          id?: never
          is_read?: boolean
          message?: string
          name?: string
          phone?: string
          topic?: string
        }
        Relationships: []
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          description: string | null
          ends_at: string | null
          id: number
          is_active: boolean
          kind: Database["public"]["Enums"]["coupon_kind"]
          max_discount: number | null
          min_order: number
          per_customer_limit: number
          starts_at: string | null
          updated_at: string
          usage_limit: number | null
          value: number
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: never
          is_active?: boolean
          kind: Database["public"]["Enums"]["coupon_kind"]
          max_discount?: number | null
          min_order?: number
          per_customer_limit?: number
          starts_at?: string | null
          updated_at?: string
          usage_limit?: number | null
          value: number
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: never
          is_active?: boolean
          kind?: Database["public"]["Enums"]["coupon_kind"]
          max_discount?: number | null
          min_order?: number
          per_customer_limit?: number
          starts_at?: string | null
          updated_at?: string
          usage_limit?: number | null
          value?: number
        }
        Relationships: []
      }
      deletion_requests: {
        Row: {
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          entity_id: number
          entity_name: string
          entity_type: Database["public"]["Enums"]["deletion_entity"]
          id: number
          reason: string | null
          requested_at: string
          requested_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          was_active: boolean
        }
        Insert: {
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          entity_id: number
          entity_name: string
          entity_type: Database["public"]["Enums"]["deletion_entity"]
          id?: never
          reason?: string | null
          requested_at?: string
          requested_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          was_active: boolean
        }
        Update: {
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          entity_id?: number
          entity_name?: string
          entity_type?: Database["public"]["Enums"]["deletion_entity"]
          id?: never
          reason?: string | null
          requested_at?: string
          requested_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          was_active?: boolean
        }
        Relationships: []
      }
      delivery_areas: {
        Row: {
          created_at: string
          days_max: number | null
          days_min: number | null
          id: number
          is_serviceable: boolean
          label: string | null
          prefix: string
        }
        Insert: {
          created_at?: string
          days_max?: number | null
          days_min?: number | null
          id?: never
          is_serviceable?: boolean
          label?: string | null
          prefix: string
        }
        Update: {
          created_at?: string
          days_max?: number | null
          days_min?: number | null
          id?: never
          is_serviceable?: boolean
          label?: string | null
          prefix?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: number
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: never
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: never
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      order_events: {
        Row: {
          created_at: string
          created_by: string | null
          id: number
          note: string | null
          order_id: number
          status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: never
          note?: string | null
          order_id: number
          status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: never
          note?: string | null
          order_id?: number
          status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: number
          image_path: string | null
          line_total: number
          mrp: number
          order_id: number
          product_id: number | null
          product_name: string
          quantity: number
          size_label: string | null
          unit_price: number
        }
        Insert: {
          id?: never
          image_path?: string | null
          line_total: number
          mrp: number
          order_id: number
          product_id?: number | null
          product_name: string
          quantity: number
          size_label?: string | null
          unit_price: number
        }
        Update: {
          id?: never
          image_path?: string | null
          line_total?: number
          mrp?: number
          order_id?: number
          product_id?: number | null
          product_name?: string
          quantity?: number
          size_label?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          client_token: string | null
          coupon_code: string | null
          coupon_id: number | null
          discount: number
          courier: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: number
          note: string | null
          order_number: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          ship_city: string
          ship_line1: string
          ship_line2: string | null
          ship_name: string
          ship_phone: string
          ship_pincode: string
          ship_state: string
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          tracking_url: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          client_token?: string | null
          coupon_code?: string | null
          coupon_id?: number | null
          discount?: number
          courier?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: never
          note?: string | null
          order_number?: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          ship_city: string
          ship_line1: string
          ship_line2?: string | null
          ship_name: string
          ship_phone: string
          ship_pincode: string
          ship_state: string
          shipping_fee?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          client_token?: string | null
          coupon_code?: string | null
          coupon_id?: number | null
          discount?: number
          courier?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: never
          note?: string | null
          order_number?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          ship_city?: string
          ship_line1?: string
          ship_line2?: string | null
          ship_name?: string
          ship_phone?: string
          ship_pincode?: string
          ship_state?: string
          shipping_fee?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: number
          order_id: number
          provider: string
          provider_ref: string | null
          status: Database["public"]["Enums"]["payment_status"]
        }
        Insert: {
          amount: number
          created_at?: string
          id?: never
          order_id: number
          provider: string
          provider_ref?: string | null
          status: Database["public"]["Enums"]["payment_status"]
        }
        Update: {
          amount?: number
          created_at?: string
          id?: never
          order_id?: number
          provider?: string
          provider_ref?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt: string | null
          created_at: string
          id: number
          path: string
          product_id: number
          sort_order: number
        }
        Insert: {
          alt?: string | null
          created_at?: string
          id?: never
          path: string
          product_id: number
          sort_order?: number
        }
        Update: {
          alt?: string | null
          created_at?: string
          id?: never
          path?: string
          product_id?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          author_name: string
          body: string | null
          created_at: string
          id: number
          is_hidden: boolean
          product_id: number
          rating: number
          updated_at: string
          user_id: string
        }
        Insert: {
          author_name: string
          body?: string | null
          created_at?: string
          id?: never
          is_hidden?: boolean
          product_id: number
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string | null
          created_at?: string
          id?: never
          is_hidden?: boolean
          product_id?: number
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          badge: string | null
          barcode: string | null
          brand_id: number | null
          category_id: number
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          highlights: string | null
          how_to_use: string | null
          id: number
          is_active: boolean
          is_featured: boolean
          mrp: number
          name: string
          price: number
          rating_avg: number | null
          rating_count: number
          size_label: string | null
          sku: string | null
          slug: string
          specs: string | null
          stock: number
          updated_at: string
          variant_of: number | null
        }
        Insert: {
          badge?: string | null
          barcode?: string | null
          brand_id?: number | null
          category_id: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          highlights?: string | null
          how_to_use?: string | null
          id?: never
          is_active?: boolean
          is_featured?: boolean
          mrp: number
          name: string
          price: number
          rating_avg?: number | null
          rating_count?: number
          size_label?: string | null
          sku?: string | null
          slug: string
          specs?: string | null
          stock?: number
          updated_at?: string
          variant_of?: number | null
        }
        Update: {
          badge?: string | null
          barcode?: string | null
          brand_id?: number | null
          category_id?: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          highlights?: string | null
          how_to_use?: string | null
          id?: never
          is_active?: boolean
          is_featured?: boolean
          mrp?: number
          name?: string
          price?: number
          rating_avg?: number | null
          rating_count?: number
          size_label?: string | null
          sku?: string | null
          slug?: string
          specs?: string | null
          stock?: number
          updated_at?: string
          variant_of?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_variant_of_fkey"
            columns: ["variant_of"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          announcement: string | null
          announcement_link: string | null
          cod_enabled: boolean
          delivery_days_max: number
          delivery_days_min: number
          delivery_mode: string
          free_shipping_min: number
          hero_image_path: string | null
          hero_subtitle: string | null
          hero_title: string | null
          id: boolean
          low_stock_threshold: number
          online_payment_enabled: boolean
          payment_test_mode: boolean
          seller_city: string | null
          seller_name: string | null
          shipping_fee: number
          store_name: string
          support_email: string | null
          support_phone: string | null
          tagline: string | null
          updated_at: string
        }
        Insert: {
          announcement?: string | null
          announcement_link?: string | null
          cod_enabled?: boolean
          delivery_days_max?: number
          delivery_days_min?: number
          delivery_mode?: string
          free_shipping_min?: number
          hero_image_path?: string | null
          hero_subtitle?: string | null
          hero_title?: string | null
          id?: boolean
          low_stock_threshold?: number
          online_payment_enabled?: boolean
          payment_test_mode?: boolean
          seller_city?: string | null
          seller_name?: string | null
          shipping_fee?: number
          store_name?: string
          support_email?: string | null
          support_phone?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          announcement?: string | null
          announcement_link?: string | null
          cod_enabled?: boolean
          delivery_days_max?: number
          delivery_days_min?: number
          delivery_mode?: string
          free_shipping_min?: number
          hero_image_path?: string | null
          hero_subtitle?: string | null
          hero_title?: string | null
          id?: boolean
          low_stock_threshold?: number
          online_payment_enabled?: boolean
          payment_test_mode?: boolean
          seller_city?: string | null
          seller_name?: string | null
          shipping_fee?: number
          store_name?: string
          support_email?: string | null
          support_phone?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wishlist_items: {
        Row: {
          created_at: string
          product_id: number
          user_id: string
        }
        Insert: {
          created_at?: string
          product_id: number
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_stock: {
        Args: { p_amount: number; p_product_id: number }
        Returns: number
      }
      attempt_failed: {
        Args: { p_email?: string; p_kind: string }
        Returns: Json
      }
      attempt_status: {
        Args: { p_email?: string; p_kind: string }
        Returns: Json
      }
      attempt_succeeded: { Args: { p_kinds: string[] }; Returns: undefined }
      check_coupon: {
        Args: { p_code: string; p_subtotal: number }
        Returns: {
          code: string
          coupon_id: number
          description: string
          discount: number
        }[]
      }
      check_pincode: { Args: { p_pincode: string }; Returns: Json }
      create_order: {
        Args: {
          p_address_id: number
          p_client_token?: string
          p_coupon_code?: string
          p_note?: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_product_id?: number
          p_quantity?: number
        }
        Returns: number
      }
      decide_deletion: {
        Args: { p_approve: boolean; p_note?: string; p_request_id: number }
        Returns: undefined
      }
      delete_my_review: { Args: { p_product_id: number }; Returns: number }
      get_product_reviews: {
        Args: { p_limit?: number; p_product_id: number }
        Returns: Json
      }
      log_admin_action: {
        Args: {
          p_action: string
          p_entity: string
          p_entity_id: string
          p_summary: string
        }
        Returns: undefined
      }
      my_role: { Args: never; Returns: Database["public"]["Enums"]["app_role"] }
      my_review_state: { Args: { p_product_id: number }; Returns: Json }
      pay_order_test: {
        Args: { p_order_id: number; p_success: boolean }
        Returns: undefined
      }
      place_buy_now_order: {
        Args: {
          p_address_id: number
          p_note?: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_product_id: number
          p_quantity: number
        }
        Returns: number
      }
      place_order: {
        Args: {
          p_address_id: number
          p_note?: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
        }
        Returns: number
      }
      request_deletion: {
        Args: {
          p_entity: Database["public"]["Enums"]["deletion_entity"]
          p_id: number
          p_reason?: string
        }
        Returns: string
      }
      restore_from_bin: {
        Args: {
          p_entity: Database["public"]["Enums"]["deletion_entity"]
          p_id: number
        }
        Returns: undefined
      }
      restore_order: { Args: { p_order_id: number }; Returns: number }
      set_order_status: {
        Args: {
          p_note?: string
          p_order_id: number
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      set_order_tracking: {
        Args: {
          p_courier: string
          p_order_id: number
          p_tracking_number: string
          p_tracking_url: string
        }
        Returns: undefined
      }
      submit_review: {
        Args: { p_body?: string; p_product_id: number; p_rating: number }
        Returns: number
      }
      trash_orders: { Args: { p_order_id?: number }; Returns: number }
    }
    Enums: {
      app_role: "admin" | "staff"
      coupon_kind: "percent" | "flat"
      deletion_entity: "product" | "category"
      order_status:
        | "pending"
        | "confirmed"
        | "packed"
        | "shipped"
        | "delivered"
        | "cancelled"
      payment_method: "cod" | "online"
      payment_status: "unpaid" | "paid" | "failed" | "refunded"
      request_status: "pending" | "approved" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff"],
      coupon_kind: ["percent", "flat"],
      deletion_entity: ["product", "category"],
      order_status: [
        "pending",
        "confirmed",
        "packed",
        "shipped",
        "delivered",
        "cancelled",
      ],
      payment_method: ["cod", "online"],
      payment_status: ["unpaid", "paid", "failed", "refunded"],
      request_status: ["pending", "approved", "rejected"],
    },
  },
} as const
