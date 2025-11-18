"""
Management command to migrate existing products to branches
"""

from django.core.management.base import BaseCommand
from apps.products.models import Product, StockLevel
from apps.users.models import Branch
from apps.sales.models import Sale


class Command(BaseCommand):
    help = 'Migrate existing products to branches based on stock levels'

    def handle(self, *args, **options):
        products_without_branch = Product.objects.filter(branch__isnull=True)
        total = products_without_branch.count()
        
        if total == 0:
            self.stdout.write(self.style.SUCCESS('No products need migration'))
            return
        
        self.stdout.write(f'Found {total} products without branch assignment')
        
        migrated = 0
        duplicated = 0
        
        for product in products_without_branch:
            # Find stock levels for this product
            stock_levels = StockLevel.objects.filter(product=product)
            
            if stock_levels.exists():
                # Get all sales for this product to update them later
                sales = Sale.objects.filter(product=product)
                
                # Create a copy of this product for each branch that has stock
                for stock in stock_levels:
                    # Check if product already exists for this branch
                    existing = Product.objects.filter(
                        branch=stock.branch,
                        name=product.name
                    ).first()
                    
                    if not existing:
                        # Create new product for this branch
                        new_product = Product.objects.create(
                            branch=stock.branch,
                            name=product.name,
                            category=product.category,
                            price=product.price,
                            opening_stock=stock.quantity,
                            is_custom=product.is_custom,
                            is_active=product.is_active
                        )
                        
                        duplicated += 1
                        self.stdout.write(
                            f'  Created "{product.name}" for branch {stock.branch.pharmacy_name}'
                        )
                    else:
                        new_product = existing
                        self.stdout.write(
                            self.style.WARNING(
                                f'  Using existing "{product.name}" for {stock.branch.pharmacy_name}'
                            )
                        )
                    
                    # Update stock level to point to new product
                    stock.product = new_product
                    stock.save()
                    
                    # Update sales from this branch to point to new product
                    sales_for_branch = sales.filter(branch=stock.branch)
                    if sales_for_branch.exists():
                        sales_for_branch.update(product=new_product)
                        self.stdout.write(
                            f'    Updated {sales_for_branch.count()} sales for this branch'
                        )
                
                # Delete the original product without branch
                product.delete()
                migrated += 1
            else:
                # No stock levels, assign to first available branch
                first_branch = Branch.objects.first()
                if first_branch:
                    product.branch = first_branch
                    product.save()
                    migrated += 1
                    self.stdout.write(
                        f'  Assigned "{product.name}" to {first_branch.pharmacy_name}'
                    )
        
        self.stdout.write(
            self.style.SUCCESS(
                f'\nMigration complete: {migrated} products migrated, {duplicated} copies created'
            )
        )
