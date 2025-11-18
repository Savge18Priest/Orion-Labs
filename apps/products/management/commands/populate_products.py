"""
Management command to populate product catalog with Ghana pharmacy essentials
"""

from django.core.management.base import BaseCommand
from apps.products.models import Product
from decimal import Decimal


class Command(BaseCommand):
    help = 'Populate product catalog with Ghana pharmacy essentials'
    
    # Ghana pharmacy essential products
    PRODUCTS = [
        {"name": "Paracetamol 500mg", "category": "Pain Relief", "price": 2.50},
        {"name": "Paracetamol 1000mg", "category": "Pain Relief", "price": 4.00},
        {"name": "Ibuprofen 400mg", "category": "Pain Relief", "price": 3.00},
        {"name": "Gebedol", "category": "Pain Relief", "price": 3.50},
        {"name": "Diclofenac 50mg", "category": "Pain Relief", "price": 5.00},
        {"name": "Aspirin 75mg", "category": "Pain Relief", "price": 2.00},
        
        {"name": "Amoxicillin 250mg", "category": "Antibiotics", "price": 8.00},
        {"name": "Amoxicillin 500mg", "category": "Antibiotics", "price": 12.00},
        {"name": "Ciprofloxacin 500mg", "category": "Antibiotics", "price": 15.00},
        {"name": "Metronidazole 400mg", "category": "Antibiotics", "price": 6.00},
        {"name": "Azithromycin 500mg", "category": "Antibiotics", "price": 18.00},
        {"name": "Ampicillin 500mg", "category": "Antibiotics", "price": 10.00},
        
        {"name": "Chloroquine", "category": "Antimalarial", "price": 5.00},
        {"name": "Artemether/Lumefantrine", "category": "Antimalarial", "price": 18.00},
        {"name": "Artesunate", "category": "Antimalarial", "price": 20.00},
        {"name": "Quinine 300mg", "category": "Antimalarial", "price": 12.00},
        
        {"name": "ORS (Oral Rehydration Salts)", "category": "Hydration", "price": 1.50},
        {"name": "Dioralyte", "category": "Hydration", "price": 2.00},
        
        {"name": "Vitamin C 500mg", "category": "Supplements", "price": 4.00},
        {"name": "Multivitamin", "category": "Supplements", "price": 12.00},
        {"name": "Zinc Tablets", "category": "Supplements", "price": 8.00},
        {"name": "Folic Acid 5mg", "category": "Supplements", "price": 3.00},
        {"name": "Iron Tablets", "category": "Supplements", "price": 6.00},
        {"name": "Calcium Tablets", "category": "Supplements", "price": 7.00},
        
        {"name": "Cough Syrup", "category": "Cold & Flu", "price": 10.00},
        {"name": "Benylin Cough Syrup", "category": "Cold & Flu", "price": 15.00},
        {"name": "Strepsils", "category": "Cold & Flu", "price": 5.00},
        {"name": "Vicks VapoRub", "category": "Cold & Flu", "price": 8.00},
        
        {"name": "Antihistamine", "category": "Allergy", "price": 7.00},
        {"name": "Cetirizine 10mg", "category": "Allergy", "price": 8.00},
        {"name": "Loratadine 10mg", "category": "Allergy", "price": 9.00},
        
        {"name": "Omeprazole 20mg", "category": "Other", "price": 10.00},
        {"name": "Ranitidine 150mg", "category": "Other", "price": 8.00},
        {"name": "Buscopan", "category": "Other", "price": 12.00},
        {"name": "Loperamide", "category": "Other", "price": 6.00},
        {"name": "Prednisolone 5mg", "category": "Other", "price": 7.00},
    ]
    
    def handle(self, *args, **kwargs):
        """Execute command"""
        self.stdout.write('Populating product catalog...')
        
        created_count = 0
        updated_count = 0
        
        for product_data in self.PRODUCTS:
            product, created = Product.objects.update_or_create(
                name=product_data['name'],
                defaults={
                    'category': product_data['category'],
                    'price': Decimal(str(product_data['price'])),
                    'is_active': True
                }
            )
            
            if created:
                created_count += 1
                self.stdout.write(
                    self.style.SUCCESS(f'✓ Created: {product.name}')
                )
            else:
                updated_count += 1
                self.stdout.write(
                    self.style.WARNING(f'• Updated: {product.name}')
                )
        
        self.stdout.write(
            self.style.SUCCESS(
                f'\nCompleted! Created: {created_count}, Updated: {updated_count}'
            )
        )
