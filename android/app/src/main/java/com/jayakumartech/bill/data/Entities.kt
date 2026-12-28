package com.jayakumartech.bill.data

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "products")
data class ProductEntity(
    @PrimaryKey val id: String,
    val name: String,
    val nameTa: String = "",
    val sku: String = "",
    val price: Double,
    val qty: Int,
    val minQty: Int = 0
)

@Entity(tableName = "customers")
data class CustomerEntity(
    @PrimaryKey val id: String,
    val name: String,
    val nameTa: String = "",
    val phone: String = "",
    val address: String = ""
)

@Entity(tableName = "suppliers")
data class SupplierEntity(
    @PrimaryKey val id: String,
    val name: String,
    val nameTa: String = "",
    val phone: String = "",
    val gstin: String = "",
    val address: String = ""
)

@Entity(tableName = "invoices")
data class InvoiceEntity(
    @PrimaryKey val id: String,
    val number: String,
    val dateIso: String,
    val customerId: String = "",
    val customerName: String,
    val itemsJson: String,
    val subtotal: Double,
    val discount: Double,
    val gstRate: Double = 0.0,
    val taxAmount: Double = 0.0,
    val total: Double,
    val paymentMethod: String,
    val paidAmount: Double,
    val status: String = "active",
    val cancelReason: String = ""
)

@Entity(tableName = "purchases")
data class PurchaseEntity(
    @PrimaryKey val id: String,
    val dateIso: String,
    val supplierId: String = "",
    val supplierName: String,
    val productId: String,
    val productName: String,
    val qty: Int,
    val cost: Double,
    val total: Double
)

@Entity(tableName = "expenses")
data class ExpenseEntity(
    @PrimaryKey val id: String,
    val dateIso: String,
    val title: String,
    val category: String = "Other",
    val amount: Double
)
